import { createHash, randomBytes } from 'node:crypto';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { SignJWT, exportJWK, generateKeyPair } from 'jose';

export interface Person {
  sub: string;
  email: string;
  email_verified: boolean | string;
  name: string;
  /** Set by Google for Google Workspace accounts: the organisation's domain. */
  hd?: string;
}

export interface FakeGoogle {
  issuer: string;
  clientId: string;
  clientSecret: string;
  /** Who presses "Continue" on the next consent screen. */
  person: Person;
  /** When true, that person presses "Cancel" instead. */
  deny: boolean;
  /** Ways a hostile or broken identity provider could misbehave. */
  tamper: { audience?: string; nonce?: string; wrongKey?: boolean; alg?: 'none' | 'HS256'; issuer?: string; expired?: boolean };
  tokenRequests: URLSearchParams[];
  close(): Promise<void>;
}

/**
 * A stand-in for Google's OpenID Connect endpoints, for tests. It behaves like the real thing
 * (discovery, consent redirect, code exchange with PKCE, RS256-signed ID tokens, JWKS).
 */
export async function startFakeGoogle(): Promise<FakeGoogle> {
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const other = await generateKeyPair('RS256');
  const jwk = { ...(await exportJWK(publicKey)), kid: 'test-key-1', alg: 'RS256', use: 'sig' };
  const codes = new Map<string, { nonce: string; challenge: string; redirectUri: string; person: Person }>();

  const fake: FakeGoogle = {
    issuer: '',
    clientId: 'test-client-id.apps.googleusercontent.com',
    clientSecret: 'test-client-secret',
    person: { sub: 'google-sub-1', email: 'ada@gmail.com', email_verified: true, name: 'Ada Lovelace' },
    deny: false,
    tamper: {},
    tokenRequests: [],
    close: () => new Promise((resolve) => server.close(() => resolve())),
  };

  const send = (res: http.ServerResponse, status: number, body: unknown) => {
    res.writeHead(status, { 'content-type': 'application/json' });
    res.end(JSON.stringify(body));
  };

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', fake.issuer);
    if (url.pathname === '/.well-known/openid-configuration') {
      return send(res, 200, { issuer: fake.issuer, authorization_endpoint: `${fake.issuer}/authorize`, token_endpoint: `${fake.issuer}/token`, jwks_uri: `${fake.issuer}/jwks` });
    }
    if (url.pathname === '/jwks') return send(res, 200, { keys: [jwk] });

    if (url.pathname === '/authorize') {
      const q = url.searchParams;
      const problems = [
        q.get('client_id') !== fake.clientId && 'client_id',
        q.get('response_type') !== 'code' && 'response_type',
        !q.get('scope')?.split(' ').includes('openid') && 'scope',
        q.get('code_challenge_method') !== 'S256' && 'code_challenge_method',
        !q.get('code_challenge') && 'code_challenge',
        !q.get('state') && 'state',
        !q.get('nonce') && 'nonce',
      ].filter(Boolean);
      if (problems.length) return send(res, 400, { error: 'invalid_request', problems });
      const back = new URL(q.get('redirect_uri')!);
      back.searchParams.set('state', q.get('state')!);
      if (fake.deny) {
        back.searchParams.set('error', 'access_denied');
      } else {
        const code = randomBytes(16).toString('hex');
        codes.set(code, { nonce: q.get('nonce')!, challenge: q.get('code_challenge')!, redirectUri: q.get('redirect_uri')!, person: { ...fake.person } });
        back.searchParams.set('code', code);
      }
      res.writeHead(302, { location: back.toString() });
      return res.end();
    }

    if (url.pathname === '/token' && req.method === 'POST') {
      const chunks: Buffer[] = [];
      for await (const c of req) chunks.push(c as Buffer);
      const form = new URLSearchParams(Buffer.concat(chunks).toString());
      fake.tokenRequests.push(form);
      const grant = codes.get(form.get('code') ?? '');
      codes.delete(form.get('code') ?? '');
      if (form.get('client_id') !== fake.clientId || form.get('client_secret') !== fake.clientSecret) return send(res, 401, { error: 'invalid_client' });
      if (!grant || form.get('grant_type') !== 'authorization_code' || form.get('redirect_uri') !== grant.redirectUri) return send(res, 400, { error: 'invalid_grant' });
      if (createHash('sha256').update(form.get('code_verifier') ?? '').digest('base64url') !== grant.challenge) return send(res, 400, { error: 'invalid_grant', error_description: 'PKCE check failed' });

      const now = Math.floor(Date.now() / 1000);
      const claims = { ...grant.person, nonce: fake.tamper.nonce ?? grant.nonce };
      const iss = fake.tamper.issuer ?? fake.issuer;
      const aud = fake.tamper.audience ?? fake.clientId;
      const iat = fake.tamper.expired ? now - 7200 : now;
      let idToken: string;
      if (fake.tamper.alg === 'none') {
        const part = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
        idToken = `${part({ alg: 'none', typ: 'JWT' })}.${part({ ...claims, iss, aud, iat, exp: iat + 3600 })}.`;
      } else if (fake.tamper.alg === 'HS256') {
        // The classic trick: sign with a value the attacker knows and hope the verifier accepts HMAC.
        idToken = await new SignJWT(claims).setProtectedHeader({ alg: 'HS256' }).setIssuer(iss).setAudience(aud).setIssuedAt(iat).setExpirationTime(iat + 3600).sign(Buffer.from(JSON.stringify(jwk)));
      } else {
        idToken = await new SignJWT(claims)
          .setProtectedHeader({ alg: 'RS256', kid: 'test-key-1' })
          .setIssuer(iss)
          .setAudience(aud)
          .setIssuedAt(iat)
          .setExpirationTime(iat + 3600)
          .sign(fake.tamper.wrongKey ? other.privateKey : privateKey);
      }
      return send(res, 200, { id_token: idToken, access_token: 'unused', token_type: 'Bearer', expires_in: 3600 });
    }
    return send(res, 404, { error: 'not_found' });
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  fake.issuer = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return fake;
}
