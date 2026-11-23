import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';
import Fastify, { type FastifyError, type FastifyInstance } from 'fastify';
import type { ApiErrorBody, ApiErrorCode, ServerInfo } from '../../shared/protocol.ts';
import { accountRoutes } from './account/routes.ts';
import { googleRoutes } from './auth/google.ts';
import { authRoutes } from './auth/routes.ts';
import { blobRoutes } from './blobs.ts';
import type { Ctx } from './context.ts';
import { ApiError } from './errors.ts';
import { requestLocale, t, type MessageKey } from './i18n/index.ts';
import { DevMailer } from './mail.ts';
import { syncRoutes } from './sync/routes.ts';

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export async function buildApp(ctx: Ctx): Promise<FastifyInstance> {
  const { config } = ctx;
  const production = config.env === 'production';

  const app = Fastify({
    // A number (how many proxies to trust) is accepted at run time but missing from the type.
    trustProxy: config.trustProxy as boolean | string,
    bodyLimit: 256 * 1024,
    logger:
      config.logLevel === 'silent'
        ? false
        : {
            level: config.logLevel,
            // Addresses can carry one-time codes (Google callback), so only the path is logged. Never bodies or credentials.
            serializers: {
              req: (req) => ({ method: req.method, path: req.url.split('?')[0], ip: req.ip }),
              res: (res) => ({ status: res.statusCode }),
            },
            redact: ['req.headers.authorization', 'req.headers.cookie', 'res.headers["set-cookie"]'],
          },
  });
  if (config.logLevel !== 'silent') ctx.log = app.log;

  // ---------------------------------------------------------------------------------------------
  // Hardening
  // ---------------------------------------------------------------------------------------------
  await app.register(helmet, {
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        defaultSrc: ["'self'"],
        // 'wasm-unsafe-eval' is for the PDF reader's decoders; there is no inline or eval'd script.
        scriptSrc: ["'self'", "'wasm-unsafe-eval'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'blob:'],
        fontSrc: ["'self'", 'data:'],
        // The web app talks to this server, to job sites it reads postings from, and to the AI provider the user chose.
        connectSrc: ["'self'", 'https:'],
        workerSrc: ["'self'", 'blob:'],
        manifestSrc: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
        ...(production ? { upgradeInsecureRequests: [] } : {}),
      },
    },
    crossOriginEmbedderPolicy: false,
    hsts: production ? { maxAge: 31_536_000, includeSubDomains: true } : false,
    referrerPolicy: { policy: 'no-referrer' },
  });

  await app.register(cors, {
    delegator: (req, callback) => {
      const origin = req.headers.origin;
      const web = typeof origin === 'string' && config.webOrigins.includes(origin);
      const native = typeof origin === 'string' && config.nativeOrigins.includes(origin);
      callback(null, {
        origin: web || native ? origin : false,
        // Only our own web app may send the session cookie.
        credentials: web,
        methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'],
        allowedHeaders: ['authorization', 'content-type', 'x-applycator-client', 'accept-language'],
        maxAge: 600,
      });
    },
  });

  await app.register(cookie);

  if (config.rateLimit.enabled) {
    await app.register(rateLimit, {
      global: true,
      max: 600,
      timeWindow: 60_000,
      errorResponseBuilder: (_req, context) =>
        new ApiError(429, 'rate_limited', 'error.tooManyRequests', { retryAfter: Math.ceil(context.ttl / 1000) }),
    });
  }

  app.setErrorHandler((err: FastifyError | ApiError, req, reply) => {
    const locale = requestLocale(req);
    let status = 500;
    let code: ApiErrorCode = 'internal';
    let key: MessageKey = 'error.internal';
    let message: string | undefined;
    let extra: Pick<ApiErrorBody['error'], 'retryAfter' | 'fields' | 'pending'> = {};
    if (err instanceof ApiError) {
      ({ status, code } = err);
      message = err.messageIn(locale);
      extra = { retryAfter: err.retryAfter, fields: err.fieldsIn(locale), pending: err.pending };
    } else if (err.statusCode === 413 || err.code === 'FST_ERR_CTP_BODY_TOO_LARGE') {
      [status, code, key] = [413, 'payload_too_large', 'error.tooLarge'];
    } else if (typeof err.statusCode === 'number' && err.statusCode >= 400 && err.statusCode < 500) {
      [status, code, key] = [err.statusCode, err.statusCode === 404 ? 'not_found' : 'invalid_request', 'error.badRequest'];
    } else {
      req.log.error({ err }, 'Unhandled error');
    }
    if (extra.retryAfter) void reply.header('retry-after', String(extra.retryAfter));
    const body: ApiErrorBody = { error: { code, message: message ?? t(locale, key), ...extra } };
    return reply.code(status).send(body);
  });

  // ---------------------------------------------------------------------------------------------
  // Routes
  // ---------------------------------------------------------------------------------------------
  app.get('/healthz', async () => {
    ctx.db.get('SELECT 1');
    return { ok: true };
  });

  app.get('/v1/info', async (): Promise<ServerInfo> => ({
    name: 'applycator',
    apiVersion: 1,
    signup: config.signup.mode,
    google: { enabled: config.google !== null },
    password: { minLength: config.password.minLength },
    legal: { termsVersion: config.legal.termsVersion },
    limits: { blobBytes: config.limits.blobBytes },
    devMailbox: config.mail.devMailbox && ctx.mailer instanceof DevMailer,
  }));

  authRoutes(app, ctx);
  googleRoutes(app, ctx);
  accountRoutes(app, ctx);
  syncRoutes(app, ctx);
  blobRoutes(app, ctx);

  // Local testing only: the emails this server would have sent. The route does not exist in production.
  if (config.mail.devMailbox && ctx.mailer instanceof DevMailer) {
    const mailer = ctx.mailer;
    app.get('/dev/outbox', async (req, reply) => {
      const newestFirst = [...mailer.outbox].reverse();
      if (String(req.headers.accept ?? '').includes('application/json')) return { emails: newestFirst };
      const items = newestFirst
        .map((m) => `<article><p><b>${escapeHtml(m.subject)}</b><br><small>to ${escapeHtml(m.to)} · ${new Date(m.at).toLocaleTimeString()}</small></p><pre>${escapeHtml(m.text)}</pre></article><hr>`)
        .join('');
      return reply
        .type('text/html; charset=utf-8')
        .send(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Applycator development mailbox</title><body style="font: 15px/1.5 system-ui, sans-serif; max-width: 44rem; margin: 2rem auto; padding: 0 1rem"><h1 style="font-size: 1.2rem">Development mailbox</h1><p>Emails are not sent while testing locally. They show up here instead (newest first). Reload to refresh.</p><hr>${items || '<p>No emails yet.</p>'}</body>`);
    });
  }

  if (config.webDir) {
    await app.register(fastifyStatic, {
      root: config.webDir,
      cacheControl: false,
      setHeaders: (reply, file) => {
        // Files under assets/ have a content hash in their name; everything else must be re-checked.
        void reply.header('cache-control', /[\\/]assets[\\/]/.test(file) ? 'public, max-age=31536000, immutable' : 'no-cache');
      },
    });
  }

  app.setNotFoundHandler((req, reply) => {
    const body: ApiErrorBody = { error: { code: 'not_found', message: t(requestLocale(req), 'error.notFound') } };
    return reply.code(404).send(body);
  });

  return app;
}
