import './setup.js';
import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { api, startTestDb, stopTestDb, registerUser, uploadPdf, waitForStatus, readyPaper, fixture } from './helpers.js';
import Paper from '../models/Paper.js';
import Chat from '../models/Chat.js';
import Notes from '../models/Notes.js';
import { recoverStuckPapers } from '../controllers/papersController.js';

before(startTestDb);
after(stopTestDb);

const uploadDir = () => process.env.UPLOAD_DIR;

describe('papers', () => {
  test('upload → processing → ready with page count; response hides disk name/text', async () => {
    const u = await registerUser();
    const up = await uploadPdf(u, 'sample.pdf', 'My Transformer Paper');
    assert.equal(up.status, 201);
    assert.equal(up.body.paper.title, 'My Transformer Paper');
    assert.equal(up.body.paper.status, 'processing');
    assert.equal(up.body.paper.storedName, undefined);
    assert.equal(up.body.paper.extractedText, undefined);
    assert.match(up.body.paper.fileUrl, /^\/api\/papers\/[0-9a-f]{24}\/file$/);

    const status = await waitForStatus(u, up.body.paper.id);
    assert.equal(status.status, 'ready');
    assert.equal(status.pageCount, 4);

    const one = await api().get(`/api/papers/${up.body.paper.id}`).set(u.auth);
    assert.equal(one.status, 200);
    assert.equal(one.body.paper.extractedText, undefined, 'extracted text is never sent to clients');
  });

  test('title defaults to the file name without .pdf', async () => {
    const u = await registerUser();
    const up = await uploadPdf(u, 'sample.pdf');
    assert.equal(up.body.paper.title, 'sample');
  });

  test('rejects non-PDF mime, fake PDFs (bad magic bytes) and cleans up the file', async () => {
    const u = await registerUser();
    const before = fs.readdirSync(uploadDir()).length;

    const txt = await api().post('/api/papers').set(u.auth).attach('pdf', Buffer.from('hello'), { filename: 'a.txt', contentType: 'text/plain' });
    assert.equal(txt.status, 400);

    const fake = await api().post('/api/papers').set(u.auth).attach('pdf', Buffer.from('<html>not a pdf</html>'), { filename: 'evil.pdf', contentType: 'application/pdf' });
    assert.equal(fake.status, 400);
    assert.match(fake.body.error, /not a valid PDF/);

    const none = await api().post('/api/papers').set(u.auth);
    assert.equal(none.status, 400);

    assert.equal(fs.readdirSync(uploadDir()).length, before, 'rejected uploads leave no files behind');
  });

  test('oversized upload → 413', async () => {
    const u = await registerUser();
    const big = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(400 * 1024, 65)]);
    const res = await api().post('/api/papers').set(u.auth).attach('pdf', big, { filename: 'big.pdf', contentType: 'application/pdf' });
    assert.equal(res.status, 413);
  });

  test('image-only / unparsable PDFs end in status=error with a helpful message', async () => {
    const u = await registerUser();
    const scan = await uploadPdf(u, 'image-only.pdf');
    const s1 = await waitForStatus(u, scan.body.paper.id);
    assert.equal(s1.status, 'error');
    assert.match(s1.processingError, /No readable text/);

    const broken = await api().post('/api/papers').set(u.auth)
      .attach('pdf', Buffer.from('%PDF-1.4\nthis is garbage, not a pdf body'), { filename: 'broken.pdf', contentType: 'application/pdf' });
    assert.equal(broken.status, 201);
    const s2 = await waitForStatus(u, broken.body.paper.id);
    assert.equal(s2.status, 'error');
    assert.ok(s2.processingError);
  });

  test('requires auth on every route', async () => {
    for (const [method, url] of [['get', '/api/papers'], ['post', '/api/papers'], ['get', '/api/papers/abc'], ['get', `/api/papers/${new mongoose.Types.ObjectId()}/file`]]) {
      assert.equal((await api()[method](url)).status, 401, `${method} ${url}`);
    }
  });

  test('list: search is case-insensitive, regex metacharacters are safe, pagination is clamped', async () => {
    const u = await registerUser();
    await readyPaper(u, 'sample.pdf', 'Attention Is All You Need');
    await readyPaper(u, 'sample.pdf', 'Graph Networks (survey) [2020]');

    let res = await api().get('/api/papers?search=attention').set(u.auth);
    assert.equal(res.body.papers.length, 1);

    for (const evil of ['(', '[', '.*', '\\', '(a+)+$']) {
      res = await api().get('/api/papers').query({ search: evil }).set(u.auth);
      assert.equal(res.status, 200, `search=${evil}`);
    }
    res = await api().get('/api/papers').query({ search: '(survey)' }).set(u.auth);
    assert.equal(res.body.papers.length, 1, 'metacharacters are matched literally');

    res = await api().get('/api/papers?limit=99999&page=-5').set(u.auth);
    assert.equal(res.body.pagination.limit, 50);
    assert.equal(res.body.pagination.page, 1);

    res = await api().get('/api/papers').query({ search: { $ne: 'x' } }).set(u.auth);
    assert.equal(res.status, 200);
  });

  test('authenticated file download works; static /uploads is NOT exposed', async () => {
    const u = await registerUser();
    const p = await readyPaper(u);
    const res = await api().get(p.fileUrl).set(u.auth).buffer(true).parse((r, cb) => {
      const chunks = []; r.on('data', (c) => chunks.push(c)); r.on('end', () => cb(null, Buffer.concat(chunks)));
    });
    assert.equal(res.status, 200);
    assert.match(res.headers['content-type'], /application\/pdf/);
    assert.equal(res.body.subarray(0, 5).toString(), '%PDF-');

    const [file] = fs.readdirSync(uploadDir());
    assert.equal((await api().get(`/uploads/papers/${file}`)).status, 404);
  });

  test('tenant isolation: other users get 404 for status/get/file/tags/delete', async () => {
    const owner = await registerUser();
    const other = await registerUser();
    const p = await readyPaper(owner);
    for (const [method, url, body] of [
      ['get', `/api/papers/${p.id}`], ['get', `/api/papers/${p.id}/status`], ['get', `/api/papers/${p.id}/file`],
      ['patch', `/api/papers/${p.id}/tags`, { tags: ['x'] }], ['delete', `/api/papers/${p.id}`]
    ]) {
      const res = await api()[method](url).set(other.auth).send(body);
      assert.equal(res.status, 404, `${method} ${url}`);
    }
    assert.equal((await api().get(`/api/papers/${p.id}`).set(owner.auth)).status, 200, 'owner unaffected');
    assert.equal((await api().get('/api/papers').set(other.auth)).body.papers.length, 0);
  });

  test('invalid ObjectId → 400 (not 500)', async () => {
    const u = await registerUser();
    const res = await api().get('/api/papers/not-an-id').set(u.auth);
    assert.equal(res.status, 400);
  });

  test('tags: dedupe, trim, validate', async () => {
    const u = await registerUser();
    const p = await readyPaper(u);
    let res = await api().patch(`/api/papers/${p.id}/tags`).set(u.auth).send({ tags: [' nlp ', 'nlp', 'transformers'] });
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.paper.tags, ['nlp', 'transformers']);

    res = await api().patch(`/api/papers/${p.id}/tags`).set(u.auth).send({ tags: 'nlp' });
    assert.equal(res.status, 400);
    res = await api().patch(`/api/papers/${p.id}/tags`).set(u.auth).send({ tags: Array.from({ length: 11 }, (_, i) => `t${i}`) });
    assert.equal(res.status, 400);
  });

  test('delete removes file, chats and notes', async () => {
    const u = await registerUser();
    const p = await readyPaper(u);
    await api().put(`/api/notes/${p.id}`).set(u.auth).send({ content: 'hello' });
    await Chat.create({ userId: u.id, paperId: p.id, title: 't', messages: [{ role: 'user', content: 'q' }] });
    const filesBefore = fs.readdirSync(uploadDir()).length;

    const res = await api().delete(`/api/papers/${p.id}`).set(u.auth);
    assert.equal(res.status, 200);
    assert.equal(fs.readdirSync(uploadDir()).length, filesBefore - 1);
    assert.equal(await Chat.countDocuments({ paperId: p.id }), 0);
    assert.equal(await Notes.countDocuments({ paperId: p.id }), 0);
    assert.equal(await Paper.countDocuments({ _id: p.id }), 0);
    assert.equal((await api().get(`/api/papers/${p.id}`).set(u.auth)).status, 404);
  });

  test('recoverStuckPapers fails papers stuck in processing but leaves fresh ones', async () => {
    const u = await registerUser();
    const old = await Paper.create({ userId: u.id, title: 'old', fileName: 'o.pdf', storedName: 'o.pdf', status: 'processing' });
    await Paper.collection.updateOne({ _id: old._id }, { $set: { createdAt: new Date(Date.now() - 10 * 60 * 1000) } });
    const fresh = await Paper.create({ userId: u.id, title: 'fresh', fileName: 'f.pdf', storedName: 'f.pdf', status: 'processing' });

    assert.equal(await recoverStuckPapers(), 1);
    assert.equal((await Paper.findById(old._id)).status, 'error');
    assert.equal((await Paper.findById(fresh._id)).status, 'processing');
  });

  test('path traversal in stored name cannot escape the upload dir', async () => {
    const u = await registerUser();
    const secret = path.join(path.dirname(uploadDir()), 'secret.txt');
    fs.writeFileSync(secret, 'top secret');
    const p = await Paper.create({ userId: u.id, title: 'x', fileName: 'x.pdf', storedName: `../${path.basename(secret)}`, status: 'ready' });
    const res = await api().get(`/api/papers/${p._id}/file`).set(u.auth);
    assert.equal(res.status, 404);
    fs.rmSync(secret);
  });
});
