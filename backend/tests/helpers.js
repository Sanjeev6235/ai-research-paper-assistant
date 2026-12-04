import request from 'supertest';
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createApp } from '../app.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { fakeGroq } from './setup.js';

const dir = path.dirname(fileURLToPath(import.meta.url));
export const fixture = (name) => path.join(dir, 'fixtures', name);

export const app = createApp();
export const api = () => request(app);

export const startTestDb = async () => {
  await connectDB();
  await mongoose.connection.dropDatabase();
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
};

export const stopTestDb = async () => {
  await mongoose.connection.dropDatabase();
  await disconnectDB();
  await fakeGroq.close();
  fs.rmSync(process.env.UPLOAD_DIR, { recursive: true, force: true });
};

let counter = 0;
export const registerUser = async (overrides = {}) => {
  counter += 1;
  const body = { name: `User ${counter}`, email: `user${counter}-${Date.now()}@test.dev`, password: 'password123', ...overrides };
  const res = await api().post('/api/auth/register').send(body);
  if (res.status !== 201) throw new Error(`register failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { ...body, token: res.body.token, id: res.body.user.id, auth: { Authorization: `Bearer ${res.body.token}` } };
};

export const uploadPdf = (user, file = 'sample.pdf', title) => {
  const req = api().post('/api/papers').set(user.auth).attach('pdf', fixture(file), { contentType: 'application/pdf' });
  return title ? req.field('title', title) : req;
};

export const waitForStatus = async (user, id, want = 'ready', timeoutMs = 15000) => {
  const start = Date.now();
  for (;;) {
    const res = await api().get(`/api/papers/${id}/status`).set(user.auth);
    if (res.body.status === want) return res.body;
    if (res.body.status !== 'processing') return res.body;
    if (Date.now() - start > timeoutMs) throw new Error(`timed out waiting for ${want}; last=${JSON.stringify(res.body)}`);
    await new Promise((r) => setTimeout(r, 100));
  }
};

export const readyPaper = async (user, file = 'sample.pdf', title) => {
  const up = await uploadPdf(user, file, title);
  if (up.status !== 201) throw new Error(`upload failed ${up.status} ${JSON.stringify(up.body)}`);
  await waitForStatus(user, up.body.paper.id);
  return up.body.paper;
};

/** POST to the SSE chat endpoint and return the parsed events. */
export const chat = async (user, paperId, body) => {
  const res = await api()
    .post(`/api/ai/${paperId}/chat`)
    .set(user.auth)
    .send(body)
    .buffer(true)
    .parse((r, cb) => { let d = ''; r.setEncoding('utf8'); r.on('data', (c) => { d += c; }); r.on('end', () => cb(null, d)); });
  const events = typeof res.body === 'string'
    ? res.body.split('\n\n').filter((l) => l.startsWith('data: ')).map((l) => JSON.parse(l.slice(6)))
    : [];
  return { status: res.status, events, raw: res.body, headers: res.headers };
};
