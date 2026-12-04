import './setup.js';
import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { api, startTestDb, stopTestDb, registerUser, readyPaper } from './helpers.js';

before(startTestDb);
after(stopTestDb);

describe('notes & highlights', () => {
  test('get → null, save, update, validation and size cap', async () => {
    const u = await registerUser();
    const p = await readyPaper(u);
    assert.equal((await api().get(`/api/notes/${p.id}`).set(u.auth)).body.notes, null);

    let res = await api().put(`/api/notes/${p.id}`).set(u.auth).send({ content: 'first' });
    assert.equal(res.status, 200);
    res = await api().put(`/api/notes/${p.id}`).set(u.auth).send({ content: 'second' });
    assert.equal(res.body.notes.content, 'second');
    assert.equal((await api().get(`/api/notes/${p.id}`).set(u.auth)).body.notes.content, 'second');

    assert.equal((await api().put(`/api/notes/${p.id}`).set(u.auth).send({})).status, 400);
    assert.equal((await api().put(`/api/notes/${p.id}`).set(u.auth).send({ content: 'x'.repeat(100_001) })).status, 400);
  });

  test('empty content can be saved (clearing notes)', async () => {
    const u = await registerUser();
    const p = await readyPaper(u);
    await api().put(`/api/notes/${p.id}`).set(u.auth).send({ content: 'abc' });
    const res = await api().put(`/api/notes/${p.id}`).set(u.auth).send({ content: '' });
    assert.equal(res.status, 200);
    assert.equal(res.body.notes.content, '');
  });

  test('highlights: add, validate, remove', async () => {
    const u = await registerUser();
    const p = await readyPaper(u);
    let res = await api().post(`/api/notes/${p.id}/highlights`).set(u.auth)
      .send({ text: 'self-attention', color: '#FBBF24', pageNumber: 1, position: { x: 1, y: 2, width: 3, height: 4 } });
    assert.equal(res.status, 201);
    assert.equal(res.body.highlights.length, 1);
    const hid = res.body.highlights[0]._id;

    assert.equal((await api().post(`/api/notes/${p.id}/highlights`).set(u.auth).send({ text: '' })).status, 400);
    assert.equal((await api().post(`/api/notes/${p.id}/highlights`).set(u.auth).send({ text: 'x', color: 'red' })).status, 400);

    res = await api().delete(`/api/notes/${p.id}/highlights/${hid}`).set(u.auth);
    assert.equal(res.status, 200);
    assert.equal(res.body.highlights.length, 0);
  });

  test('cannot read or write notes on papers you do not own', async () => {
    const owner = await registerUser();
    const intruder = await registerUser();
    const p = await readyPaper(owner);
    assert.equal((await api().get(`/api/notes/${p.id}`).set(intruder.auth)).status, 404);
    assert.equal((await api().put(`/api/notes/${p.id}`).set(intruder.auth).send({ content: 'x' })).status, 404);
    assert.equal((await api().post(`/api/notes/${p.id}/highlights`).set(intruder.auth).send({ text: 'x' })).status, 404);
    assert.equal((await api().get(`/api/notes/${new mongoose.Types.ObjectId()}`).set(owner.auth)).status, 404);
  });
});
