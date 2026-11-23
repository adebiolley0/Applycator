// Runs the stand-in Google issuer as its own process, for the browser end-to-end tests.
// Prints one line of JSON with its address and credentials, then serves until stopped.
// The "person" who signs in can be changed with: POST /person { sub, email, email_verified, name }
import http from 'node:http';
import { startFakeGoogle } from './fake-google.ts';

const fake = await startFakeGoogle();
// A side door for the tests to choose who signs in next.
const control = http.createServer(async (req, res) => {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  if (req.method === 'POST' && req.url === '/person') fake.person = JSON.parse(Buffer.concat(chunks).toString());
  if (req.method === 'POST' && req.url === '/deny') fake.deny = JSON.parse(Buffer.concat(chunks).toString());
  res.writeHead(204).end();
});
await new Promise<void>((resolve) => control.listen(0, '127.0.0.1', resolve));
const address = control.address();
console.log(JSON.stringify({ issuer: fake.issuer, clientId: fake.clientId, clientSecret: fake.clientSecret, control: `http://127.0.0.1:${typeof address === 'object' && address ? address.port : 0}` }));
process.on('SIGTERM', () => void fake.close().then(() => process.exit(0)));
