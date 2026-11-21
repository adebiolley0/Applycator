import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import type { AuthResponse, DeviceInfo } from '../../shared/protocol.ts';
import { buildApp } from '../src/app.ts';
import { testConfig, type Config } from '../src/config.ts';
import { createContext, type Ctx } from '../src/context.ts';
import { DevMailer } from '../src/mail.ts';

export const WEB = 'http://localhost:8787';
export const PASSWORD = 'river-stone-lantern-42';

export interface TestServer {
  app: FastifyInstance;
  ctx: Ctx;
  config: Config;
  mailer: DevMailer;
  /** Moves the server's clock forward. */
  advance(ms: number): void;
  close(): Promise<void>;
}

export async function startServer(overrides: Partial<Config> = {}): Promise<TestServer> {
  const dataDir = mkdtempSync(path.join(tmpdir(), 'applycator-test-'));
  const config = testConfig({ dataDir, ...overrides });
  const mailer = new DevMailer();
  let offset = 0;
  const ctx = createContext(config, { mailer, now: () => Date.now() + offset });
  const app = await buildApp(ctx);
  return {
    app,
    ctx,
    config,
    mailer,
    advance: (ms) => {
      offset += ms;
    },
    close: async () => {
      await app.close();
      ctx.db.close();
      rmSync(dataDir, { recursive: true, force: true });
    },
  };
}

export const device = (n = 1, platform: DeviceInfo['platform'] = 'ios'): DeviceInfo => ({
  deviceId: `device-${n}-abcdefgh`,
  name: `Test device ${n}`,
  platform,
});

export interface Reply<T = any> {
  status: number;
  body: T;
  headers: Record<string, string | string[] | number | undefined>;
  raw: Buffer;
  location?: string;
}

/** A pretend device or browser: remembers cookies and its access token between requests. */
export class Client {
  cookies: Record<string, string> = {};
  token?: string;
  refreshToken?: string;
  private app: FastifyInstance;
  private defaults: Record<string, string>;

  constructor(server: TestServer | FastifyInstance, defaults: Record<string, string> = {}) {
    this.app = 'app' in server ? server.app : server;
    this.defaults = defaults;
  }

  /** A browser tab of our own web app: sends Origin and the custom header like the real client does. */
  static browser(server: TestServer, origin = WEB): Client {
    return new Client(server, { origin, 'x-applycator-client': 'web' });
  }

  async request<T = any>(method: string, url: string, body?: unknown, headers: Record<string, string> = {}): Promise<Reply<T>> {
    const all: Record<string, string> = { ...this.defaults, ...headers };
    if (this.token && !('authorization' in all)) all.authorization = `Bearer ${this.token}`;
    if (all.authorization === '') delete all.authorization;
    const res = await this.app.inject({
      method: method as 'GET',
      url,
      headers: all,
      cookies: this.cookies,
      ...(body === undefined ? {} : Buffer.isBuffer(body) ? { payload: body } : { payload: JSON.stringify(body), headers: { ...all, 'content-type': 'application/json' } }),
    });
    for (const c of res.cookies) {
      if (c.value === '' || (c.maxAge !== undefined && c.maxAge <= 0) || (c.expires && c.expires.getTime() < Date.now())) delete this.cookies[c.name];
      else this.cookies[c.name] = c.value;
    }
    let parsed: unknown = undefined;
    try {
      parsed = res.payload ? JSON.parse(res.payload) : undefined;
    } catch {
      parsed = res.payload;
    }
    return { status: res.statusCode, body: parsed as T, headers: res.headers, raw: res.rawPayload, location: res.headers.location as string | undefined };
  }

  get = <T = any>(url: string, headers?: Record<string, string>) => this.request<T>('GET', url, undefined, headers);
  post = <T = any>(url: string, body: unknown = {}, headers?: Record<string, string>) => this.request<T>('POST', url, body, headers);
  put = <T = any>(url: string, body: unknown, headers?: Record<string, string>) => this.request<T>('PUT', url, body, headers);
  patch = <T = any>(url: string, body: unknown) => this.request<T>('PATCH', url, body);
  delete = <T = any>(url: string) => this.request<T>('DELETE', url);

  adopt(auth: AuthResponse): AuthResponse {
    this.token = auth.accessToken;
    if (auth.refreshToken) this.refreshToken = auth.refreshToken;
    return auth;
  }
}

/** Reads the code out of the newest email to an address. */
export function codeFor(server: TestServer, email: string): string {
  const mail = server.mailer.latest(email);
  if (!mail) throw new Error(`No email was sent to ${email}`);
  const m = /\n {4}(\d[\d ]+\d)\n/.exec(mail.text);
  if (!m) throw new Error(`No code in the email "${mail.subject}"`);
  return m[1].replace(/ /g, '');
}

/** Creates a confirmed account and returns a signed-in client for it. */
export async function signUp(server: TestServer, email: string, options: { password?: string; device?: DeviceInfo; client?: Client; transport?: 'cookie' | 'body' } = {}): Promise<Client> {
  const client = options.client ?? new Client(server);
  const password = options.password ?? PASSWORD;
  const res = await client.post('/v1/auth/signup', { email, password, name: 'Test Person', acceptTerms: true });
  if (res.status !== 202) throw new Error(`Sign-up failed: ${res.status} ${JSON.stringify(res.body)}`);
  const verified = await client.post<AuthResponse>('/v1/auth/verify-email', {
    email,
    code: codeFor(server, email),
    pending: res.body.pending,
    device: options.device ?? device(1),
    transport: options.transport ?? 'body',
  });
  if (verified.status !== 200) throw new Error(`Verification failed: ${verified.status} ${JSON.stringify(verified.body)}`);
  client.adopt(verified.body);
  return client;
}

/** Signs in on another device of an existing account. */
export async function signIn(server: TestServer, email: string, n: number, password = PASSWORD): Promise<Client> {
  const client = new Client(server);
  const res = await client.post<AuthResponse>('/v1/auth/login', { email, password, device: device(n), transport: 'body' });
  if (res.status !== 200) throw new Error(`Sign-in failed: ${res.status} ${JSON.stringify(res.body)}`);
  client.adopt(res.body);
  return client;
}

/** Lists the files in a ZIP archive and reads one back (enough to check an export). */
export async function unzip(archive: Buffer): Promise<Map<string, Buffer>> {
  const { inflateRawSync } = await import('node:zlib');
  const files = new Map<string, Buffer>();
  const end = archive.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (end < 0) throw new Error('Not a ZIP archive');
  const count = archive.readUInt16LE(end + 10);
  let at = archive.readUInt32LE(end + 16);
  for (let i = 0; i < count; i++) {
    if (archive.readUInt32LE(at) !== 0x02014b50) throw new Error('Broken ZIP directory');
    const method = archive.readUInt16LE(at + 10);
    const size = archive.readUInt32LE(at + 20);
    const nameLength = archive.readUInt16LE(at + 28);
    const extra = archive.readUInt16LE(at + 30) + archive.readUInt16LE(at + 32);
    const offset = archive.readUInt32LE(at + 42);
    const name = archive.subarray(at + 46, at + 46 + nameLength).toString();
    const dataAt = offset + 30 + archive.readUInt16LE(offset + 26) + archive.readUInt16LE(offset + 28);
    const body = archive.subarray(dataAt, dataAt + size);
    files.set(name, method === 8 ? inflateRawSync(body) : Buffer.from(body));
    at += 46 + nameLength + extra;
  }
  return files;
}
