import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { checkTranslation, formatProblems, staleExceptions, type Catalog } from '../../shared/i18n/check.ts';
import { LOCALES } from '../../shared/i18n/locales.ts';
import { exceptions } from '../src/i18n/en.ts';
import { CATALOGS } from '../src/i18n/index.ts';
import { Client, PASSWORD, codeFor, signUp, startServer, type TestServer } from './helpers.ts';

const asCatalog = (messages: object): Catalog => ({ server: messages as Catalog[string] });
const prefixed = (list: Record<string, unknown> | undefined) => Object.fromEntries(Object.entries(list ?? {}).map(([k, v]) => [`server.${k}`, v]));

describe('server messages', () => {
  test('every language matches the English (complete, same placeholders, glossary)', () => {
    const scoped = { glossary: prefixed(exceptions.glossary), same: prefixed(exceptions.same) } as typeof exceptions;
    const problems = LOCALES.filter((l) => l !== 'en').flatMap((l) => checkTranslation(asCatalog(CATALOGS.en), asCatalog(CATALOGS[l]), l, scoped));
    assert.deepEqual(problems, [], `\n${formatProblems(problems)}\n`);
    assert.deepEqual(staleExceptions(asCatalog(CATALOGS.en), scoped), []);
  });
});

describe('answers and emails in the right language', () => {
  let s: TestServer;
  before(async () => void (s = await startServer()));
  after(() => s.close());

  test('an error is answered in the language of the request, and in English without one', async () => {
    const body = { email: 'nobody@example.com', password: 'not-the-password-1', device: { deviceId: 'device-fr-abcdefgh', name: 'Phone', platform: 'ios' }, transport: 'body' };
    const fr = await new Client(s, { 'accept-language': 'fr-BE,fr;q=0.9' }).post('/v1/auth/login', body);
    assert.equal(fr.status, 401);
    assert.equal(fr.body.error.code, 'invalid_credentials');
    assert.equal(fr.body.error.message, 'L’adresse e-mail ou le mot de passe est incorrect.');
    const en = await new Client(s).post('/v1/auth/login', body);
    assert.equal(en.body.error.message, 'The email address or password is not right.');
  });

  test('emails are written in the account’s language', async () => {
    const c = new Client(s, { 'accept-language': 'de-DE,de;q=0.9,en;q=0.5' });
    const res = await c.post('/v1/auth/signup', { email: 'hanna@example.com', password: PASSWORD, name: 'Hanna', acceptTerms: true });
    assert.equal(res.status, 202);
    const mail = s.mailer.latest('hanna@example.com')!;
    assert.match(mail.subject, /ist dein Applycator-Code/);
    assert.match(mail.text, /Gib diesen Code in der App ein/);
    assert.match(codeFor(s, 'hanna@example.com'), /^\d{6}$/, 'the code is where devices look for it');

    // The app changes the account's language: the next email follows it.
    const signedIn = await signUp(s, 'switch@example.com', { client: new Client(s, { 'accept-language': 'de' }) });
    const patched = await signedIn.patch('/v1/account', { locale: 'it' });
    assert.equal(patched.body.user.locale, 'it');
    assert.equal((await signedIn.patch('/v1/account', { locale: 'xx' })).status, 400);
    await signedIn.post('/v1/account/password', { currentPassword: PASSWORD, newPassword: 'another-long-password-7' });
    assert.match(s.mailer.latest('switch@example.com')!.subject, /La tua password di Applycator/);
  });
});
