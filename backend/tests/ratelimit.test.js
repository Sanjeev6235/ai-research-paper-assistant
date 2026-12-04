process.env.AI_RATE_LIMIT_PER_MIN = '3';
process.env.AUTH_RATE_LIMIT_PER_15MIN = '4';
await import('./setup.js');
const { test, before, after } = await import('node:test');
const assert = (await import('node:assert/strict')).default;
const { api, startTestDb, stopTestDb, registerUser } = await import('./helpers.js');

before(startTestDb);
after(stopTestDb);

test('AI endpoints are rate limited per user, not globally', async () => {
  const a = await registerUser();
  const b = await registerUser();
  const fake = '64b64b64b64b64b64b64b64b';
  const statuses = [];
  for (let i = 0; i < 5; i++) statuses.push((await api().get(`/api/ai/${fake}/summary`).set(a.auth)).status);
  assert.deepEqual(statuses.slice(0, 3), [404, 404, 404]);
  assert.deepEqual(statuses.slice(3), [429, 429]);
  assert.equal((await api().get(`/api/ai/${fake}/summary`).set(b.auth)).status, 404, 'other users are unaffected');
});

test('login brute force is throttled', async () => {
  const body = { email: 'victim@test.dev', password: 'guess-guess' };
  const statuses = [];
  for (let i = 0; i < 6; i++) statuses.push((await api().post('/api/auth/login').send(body)).status);
  assert.ok(statuses.includes(429), `statuses: ${statuses}`);
  assert.equal(statuses[0], 401);
});
