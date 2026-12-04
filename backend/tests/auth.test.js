import './setup.js';
import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { api, startTestDb, stopTestDb, registerUser } from './helpers.js';

before(startTestDb);
after(stopTestDb);

describe('auth', () => {
  test('register returns token + public user (no password)', async () => {
    const res = await api().post('/api/auth/register').send({ name: 'Ada', email: 'Ada@Example.com ', password: 'password123' });
    assert.equal(res.status, 201);
    assert.ok(res.body.token);
    assert.equal(res.body.user.email, 'ada@example.com', 'email normalised');
    assert.equal(res.body.user.password, undefined);
    assert.equal(res.body.user.preferences.theme, 'dark');
  });

  test('duplicate email → 409 (case-insensitive)', async () => {
    await api().post('/api/auth/register').send({ name: 'A', email: 'dup@test.dev', password: 'password123' });
    const res = await api().post('/api/auth/register').send({ name: 'B', email: 'DUP@test.dev', password: 'password123' });
    assert.equal(res.status, 409);
  });

  test('validation: short password, bad email, missing name', async () => {
    const cases = [
      [{ name: 'A', email: 'a@b.co', password: 'short' }, /8 characters/],
      [{ name: 'A', email: 'not-an-email', password: 'password123' }, /valid email/],
      [{ email: 'a@b.co', password: 'password123' }, /./]
    ];
    for (const [body, rx] of cases) {
      const res = await api().post('/api/auth/register').send(body);
      assert.equal(res.status, 400, JSON.stringify(body));
      assert.match(res.body.error, rx);
    }
  });

  test('login success / wrong password / unknown email use the same generic error', async () => {
    const u = await registerUser();
    const ok = await api().post('/api/auth/login').send({ email: u.email, password: u.password });
    assert.equal(ok.status, 200);
    assert.ok(ok.body.token);

    const bad = await api().post('/api/auth/login').send({ email: u.email, password: 'wrong-password' });
    const unknown = await api().post('/api/auth/login').send({ email: 'nobody@test.dev', password: 'whatever123' });
    assert.equal(bad.status, 401);
    assert.equal(unknown.status, 401);
    assert.equal(bad.body.error, unknown.body.error);
  });

  test('NoSQL operator injection in login is rejected', async () => {
    const res = await api().post('/api/auth/login').send({ email: { $ne: null }, password: { $ne: null } });
    assert.equal(res.status, 400);
  });

  test('/me requires a valid token', async () => {
    const u = await registerUser();
    assert.equal((await api().get('/api/auth/me')).status, 401);
    assert.equal((await api().get('/api/auth/me').set('Authorization', 'Bearer garbage')).status, 401);
    const me = await api().get('/api/auth/me').set(u.auth);
    assert.equal(me.status, 200);
    assert.equal(me.body.user.email, u.email);
  });

  test('tokens signed with another secret, alg=none, or for deleted users are rejected', async () => {
    const forged = jwt.sign({ userId: '64b64b64b64b64b64b64b64b' }, 'other-secret');
    assert.equal((await api().get('/api/auth/me').set('Authorization', `Bearer ${forged}`)).status, 401);

    const none = `${Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url')}.${Buffer.from('{"userId":"x"}').toString('base64url')}.`;
    assert.equal((await api().get('/api/auth/me').set('Authorization', `Bearer ${none}`)).status, 401);

    const valid = jwt.sign({ userId: '64b64b64b64b64b64b64b64b' }, process.env.JWT_SECRET);
    const res = await api().get('/api/auth/me').set('Authorization', `Bearer ${valid}`);
    assert.equal(res.status, 401);
    assert.match(res.body.error, /User not found/);
  });

  test('preferences: partial update keeps other fields; invalid values rejected', async () => {
    const u = await registerUser();
    let res = await api().patch('/api/auth/preferences').set(u.auth).send({ eli5Mode: true });
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.preferences, { theme: 'dark', eli5Mode: true });

    res = await api().patch('/api/auth/preferences').set(u.auth).send({ theme: 'light' });
    assert.deepEqual(res.body.preferences, { theme: 'light', eli5Mode: true });

    res = await api().patch('/api/auth/preferences').set(u.auth).send({ theme: 'neon' });
    assert.equal(res.status, 400);
  });

  test('malformed JSON → 400 JSON error; unknown API route → 404 JSON', async () => {
    const bad = await api().post('/api/auth/login').set('Content-Type', 'application/json').send('{"email":');
    assert.equal(bad.status, 400);
    assert.match(bad.body.error, /Invalid JSON/);
    const nf = await api().get('/api/nope');
    assert.equal(nf.status, 404);
    assert.ok(nf.body.error);
  });

  test('health endpoint reports db + ai status; security headers present', async () => {
    const res = await api().get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.db, 'up');
    assert.equal(res.body.ai, 'configured');
    assert.ok(res.headers['content-security-policy']);
    assert.equal(res.headers['x-powered-by'], undefined);
  });
});
