import { loadConfig } from './config.ts';
import { createContext } from './context.ts';
import { buildApp } from './app.ts';
import { scheduleMaintenance } from './jobs.ts';

const config = loadConfig();
const ctx = createContext(config);
const app = await buildApp(ctx);
const stopJobs = scheduleMaintenance(ctx);

const shutdown = async (signal: string) => {
  app.log.info(`${signal} received, shutting down`);
  stopJobs();
  await app.close();
  ctx.db.close();
  process.exit(0);
};
process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));

await app.listen({ host: config.host, port: config.port });

if (config.env !== 'production') {
  const lines = [
    '',
    `  Applycator server   ${config.publicUrl}`,
    `  Data folder         ${config.dataDir}`,
    `  Web app             ${config.webDir ? `${config.publicUrl}/` : 'not built (run "npm run build" in app/), or use "npm run dev" in app/'}`,
    `  Emails              ${config.mail.devMailbox ? `not sent; read them at ${config.publicUrl}/dev/outbox` : 'sent through SMTP'}`,
    `  Google sign-in      ${config.google ? `on (redirect address: ${config.publicUrl}/v1/auth/google/callback)` : 'off (set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET)'}`,
    `  New accounts        ${config.signup.mode}`,
    '',
  ];
  console.log(lines.join('\n'));
}
