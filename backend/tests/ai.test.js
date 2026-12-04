import './setup.js';
import { fakeGroq } from './setup.js';
import { test, before, after, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import http from 'http';
import { app, api, startTestDb, stopTestDb, registerUser, readyPaper, uploadPdf, chat } from './helpers.js';
import Chat from '../models/Chat.js';
import Notes from '../models/Notes.js';

before(startTestDb);
after(stopTestDb);
beforeEach(() => { fakeGroq.requests.length = 0; });

describe('summary & insights', () => {
  test('summary is generated once and cached; ELI5 has a separate cache; refresh regenerates', async () => {
    const u = await registerUser();
    const p = await readyPaper(u);

    let res = await api().get(`/api/ai/${p.id}/summary`).set(u.auth);
    assert.equal(res.status, 200);
    assert.equal(res.body.cached, false);
    assert.match(res.body.summary.short, /transformer/i);
    assert.equal(fakeGroq.requests.length, 1, 'single LLM call for short+detailed');

    // Frontend sends eli5=false explicitly — the original code treated the string "false" as truthy and never cached.
    res = await api().get(`/api/ai/${p.id}/summary?eli5=false`).set(u.auth);
    assert.equal(res.body.cached, true);
    assert.equal(fakeGroq.requests.length, 1);

    res = await api().get(`/api/ai/${p.id}/summary?eli5=true`).set(u.auth);
    assert.equal(res.body.cached, false);
    assert.match(res.body.summary.short, /ELI5/);
    res = await api().get(`/api/ai/${p.id}/summary?eli5=true`).set(u.auth);
    assert.equal(res.body.cached, true);
    assert.equal(fakeGroq.requests.length, 2);

    // normal summary is not polluted by ELI5 one
    res = await api().get(`/api/ai/${p.id}/summary`).set(u.auth);
    assert.doesNotMatch(res.body.summary.short, /ELI5/);

    res = await api().get(`/api/ai/${p.id}/summary?refresh=true`).set(u.auth);
    assert.equal(res.body.cached, false);
    assert.equal(fakeGroq.requests.length, 3);
  });

  test('the LLM sees head + middle + tail of the paper, framed as untrusted data', async () => {
    const u = await registerUser();
    const p = await readyPaper(u);
    await api().get(`/api/ai/${p.id}/summary`).set(u.auth);
    const sent = fakeGroq.requests[0];
    assert.equal(sent.response_format.type, 'json_object');
    const prompt = sent.messages.map((m) => m.content).join('\n');
    assert.match(prompt, /Neural Machine Translation/);
    assert.match(prompt, /untrusted data/);
    assert.match(prompt, /<paper>/);
  });

  test('insights: generated, normalised, cached, refreshable', async () => {
    const u = await registerUser();
    const p = await readyPaper(u);
    let res = await api().get(`/api/ai/${p.id}/insights`).set(u.auth);
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.insights.contributions, ['Self-attention architecture', 'State of the art BLEU']);
    assert.equal(res.body.cached, false);

    res = await api().get(`/api/ai/${p.id}/insights`).set(u.auth);
    assert.equal(res.body.cached, true);
    assert.equal(fakeGroq.requests.length, 1);

    res = await api().get(`/api/ai/${p.id}/insights?refresh=true`).set(u.auth);
    assert.equal(res.body.cached, false);
  });

  test('papers that are processing / failed / foreign are rejected', async () => {
    const owner = await registerUser();
    const other = await registerUser();
    const ready = await readyPaper(owner);
    const scan = (await uploadPdf(owner, 'image-only.pdf')).body.paper;
    await new Promise((r) => setTimeout(r, 600));

    assert.equal((await api().get(`/api/ai/${ready.id}/summary`).set(other.auth)).status, 404);
    assert.equal((await api().get(`/api/ai/${new mongoose.Types.ObjectId()}/summary`).set(owner.auth)).status, 404);
    const failed = await api().get(`/api/ai/${scan.id}/summary`).set(owner.auth);
    assert.equal(failed.status, 400);
    assert.match(failed.body.error, /No readable text/);
    assert.equal((await api().get('/api/ai/not-an-id/summary').set(owner.auth)).status, 400);
    assert.equal((await api().get(`/api/ai/${ready.id}/summary`)).status, 401);
  });

  test('provider failures (bad key, rate limit) surface as safe SSE errors without leaking provider text', async () => {
    const u = await registerUser();
    const p = await readyPaper(u);
    // Trigger failures through chat question text (summary prompts cannot be steered), then verify via notes endpoint is separate.
    const bad = await chat(u, p.id, { question: 'FORCE_401' });
    assert.equal(bad.events.at(-1).type, 'error');
    assert.match(bad.events.at(-1).message, /credentials/i);
    assert.doesNotMatch(bad.raw, /bad key/, 'provider message is not leaked');

    const limited = await chat(u, p.id, { question: 'FORCE_429' });
    assert.equal(limited.events.at(-1).type, 'error');
    assert.match(limited.events.at(-1).message, /rate-limiting/i);
  });
});

describe('chat (SSE)', () => {
  test('streams chunks, persists the exchange once, returns sources + chat id', async () => {
    const u = await registerUser();
    const p = await readyPaper(u);
    const r = await chat(u, p.id, { question: 'How many BLEU points did the model achieve on WMT?' });

    assert.equal(r.status, 200);
    assert.match(r.headers['content-type'], /text\/event-stream/);
    assert.equal(r.headers['x-accel-buffering'], 'no');
    assert.equal(r.events[0].type, 'chatId');
    const chunks = r.events.filter((e) => e.type === 'chunk');
    assert.ok(chunks.length > 1, 'answer is streamed in several chunks');
    assert.equal(chunks.map((c) => c.content).join(''), 'The paper proposes a transformer with self-attention.');
    const done = r.events.at(-1);
    assert.equal(done.type, 'done');
    assert.ok(done.sources.length > 0);
    assert.match(done.sources[0].text, /BLEU|attention|translation/i);

    const saved = await Chat.findById(r.events[0].chatId);
    assert.equal(saved.messages.length, 2);
    assert.deepEqual(saved.messages.map((m) => m.role), ['user', 'assistant']);
    assert.equal(saved.title, 'How many BLEU points did the model achieve on WMT?'.slice(0, 50));
  });

  test('retrieval puts the relevant passage in the prompt (BM25), not an unrelated one', async () => {
    const u = await registerUser();
    const p = await readyPaper(u);
    await chat(u, p.id, { question: 'How long did training take and on how many GPUs?' });
    const prompt = fakeGroq.requests.at(-1).messages.at(-1).content;
    assert.match(prompt, /eight GPUs/);
    await chat(u, p.id, { question: 'What happens in the Calvin cycle in the stroma?' });
    assert.match(fakeGroq.requests.at(-1).messages.at(-1).content, /thylakoid/);
  });

  test('follow-up turns: history is sent once (question not duplicated) and the chat grows to 4 messages', async () => {
    const u = await registerUser();
    const p = await readyPaper(u);
    const first = await chat(u, p.id, { question: 'What is the main contribution?' });
    const chatId = first.events[0].chatId;

    const second = await chat(u, p.id, { question: 'Why does quadratic memory matter?', chatId });
    assert.equal(second.events[0].chatId, chatId, 'reuses the chat');

    const msgs = fakeGroq.requests.at(-1).messages;
    const userTurns = msgs.filter((m) => m.role === 'user');
    assert.equal(userTurns.length, 2, 'previous question + new question');
    const dupes = msgs.filter((m) => m.content.includes('Why does quadratic memory matter?'));
    assert.equal(dupes.length, 1, 'the new question appears exactly once');

    const saved = await Chat.findById(chatId);
    assert.equal(saved.messages.length, 4);
  });

  test('ELI5 flag changes the system prompt', async () => {
    const u = await registerUser();
    const p = await readyPaper(u);
    await chat(u, p.id, { question: 'Explain the model', eli5: true });
    assert.match(fakeGroq.requests.at(-1).messages[0].content, /10-year-old/);
    await chat(u, p.id, { question: 'Explain the model', eli5: false });
    assert.doesNotMatch(fakeGroq.requests.at(-1).messages[0].content, /10-year-old/);
  });

  test('failed generations are not persisted and leave no orphan chat', async () => {
    const u = await registerUser();
    const p = await readyPaper(u);
    const r = await chat(u, p.id, { question: 'FORCE_429 please' });
    assert.equal(r.events.at(-1).type, 'error');
    assert.equal(await Chat.countDocuments({ userId: u.id }), 0);

    const empty = await chat(u, p.id, { question: 'FORCE_EMPTY' });
    assert.equal(empty.events.at(-1).type, 'error');
    assert.equal(await Chat.countDocuments({ userId: u.id }), 0);
  });

  test('validation: empty / huge question, bad chatId, unknown chat, other user\'s chat', async () => {
    const u = await registerUser();
    const other = await registerUser();
    const p = await readyPaper(u);

    assert.equal((await chat(u, p.id, { question: '   ' })).status, 400);
    assert.equal((await chat(u, p.id, { question: 'x'.repeat(2001) })).status, 400);
    assert.equal((await chat(u, p.id, { question: 'hi', chatId: 'nope' })).status, 400);
    assert.equal((await chat(u, p.id, { question: 'hi', chatId: String(new mongoose.Types.ObjectId()) })).status, 404);

    const ok = await chat(u, p.id, { question: 'first question' });
    const otherPaper = await readyPaper(other);
    const stolen = await chat(other, otherPaper.id, { question: 'hi', chatId: ok.events[0].chatId });
    assert.equal(stolen.status, 404, "cannot continue someone else's chat");
    assert.equal((await chat(other, p.id, { question: 'hi' })).status, 404, "cannot chat on someone else's paper");
  });

  test('chat is capped at 200 messages', async () => {
    const u = await registerUser();
    const p = await readyPaper(u);
    const full = await Chat.create({
      userId: u.id, paperId: p.id, title: 'big',
      messages: Array.from({ length: 200 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: 'x' }))
    });
    const r = await chat(u, p.id, { question: 'one more', chatId: String(full._id) });
    assert.equal(r.status, 400);
  });

  test('sessions list / get / delete and isolation', async () => {
    const u = await registerUser();
    const other = await registerUser();
    const p = await readyPaper(u);
    const r = await chat(u, p.id, { question: 'List me' });
    const chatId = r.events[0].chatId;

    const list = await api().get(`/api/chat/${p.id}/sessions`).set(u.auth);
    assert.equal(list.body.chats.length, 1);
    assert.equal(list.body.chats[0].messages, undefined, 'list does not ship full transcripts');

    const one = await api().get(`/api/chat/${chatId}`).set(u.auth);
    assert.equal(one.body.chat.messages.length, 2);
    assert.equal((await api().get(`/api/chat/${chatId}`).set(other.auth)).status, 404);
    assert.equal((await api().delete(`/api/chat/${chatId}`).set(other.auth)).status, 404);

    const all = await api().get('/api/chat').set(u.auth);
    assert.equal(all.body.chats[0].paperId.title, 'sample');

    assert.equal((await api().delete(`/api/chat/${chatId}`).set(u.auth)).status, 200);
    assert.equal((await api().get(`/api/chat/${chatId}`).set(u.auth)).status, 404);
  });
});

describe('model configuration', () => {
  test('a retired/unknown model gives an actionable error naming GROQ_MODEL', async () => {
    const u = await registerUser();
    const p = await readyPaper(u);
    const r = await chat(u, p.id, { question: 'FORCE_404' });
    const err = r.events.at(-1);
    assert.equal(err.type, 'error');
    assert.match(err.message, /GROQ_MODEL/);
    assert.match(err.message, /gpt-oss-120b/);
  });

  test('reasoning models get reasoning_effort and extra token headroom; default model is gpt-oss', async () => {
    const u = await registerUser();
    const p = await readyPaper(u);
    await api().get(`/api/ai/${p.id}/summary`).set(u.auth);
    const sent = fakeGroq.requests.at(-1);
    assert.equal(sent.model, 'openai/gpt-oss-120b');
    assert.equal(sent.reasoning_effort, 'low');
    assert.ok(sent.max_tokens >= 2000, `max_tokens=${sent.max_tokens}`);
  });
});

describe('client disconnects', () => {
  test('closing the connection mid-stream aborts the upstream LLM call and saves nothing', async () => {
    const u = await registerUser();
    const p = await readyPaper(u);
    fakeGroq.state.abortedStreams = 0;

    const server = app.listen(0, '127.0.0.1');
    await new Promise((r) => server.once('listening', r));
    const addr = new URL(`http://127.0.0.1:${server.address().port}`);
    const body = JSON.stringify({ question: 'FORCE_SLOW tell me everything' });
    await new Promise((resolve, reject) => {
      const req = http.request({
        host: addr.hostname, port: addr.port, path: `/api/ai/${p.id}/chat`, method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body), ...u.auth }
      }, (res) => {
        let first = true;
        res.on('data', (c) => {
          if (first && String(c).includes('"chunk"')) { first = false; req.destroy(); resolve(); }
        });
      });
      req.on('error', () => {});
      req.write(body); req.end();
      setTimeout(() => reject(new Error('no chunk received')), 8000);
    }).finally(() => server.closeAllConnections());

    const deadline = Date.now() + 3000;
    while (fakeGroq.state.abortedStreams < 1 && Date.now() < deadline) await new Promise((r) => setTimeout(r, 50));
    assert.equal(fakeGroq.state.abortedStreams, 1, 'upstream stream was cancelled (no wasted tokens)');
    assert.equal(await Chat.countDocuments({ userId: u.id }), 0, 'partial answers are not persisted');
    await new Promise((r) => server.close(r));
  });
});

describe('notes generation & compare', () => {
  test('generate-notes stores AI notes without clobbering user notes', async () => {
    const u = await registerUser();
    const p = await readyPaper(u);
    await api().put(`/api/notes/${p.id}`).set(u.auth).send({ content: 'my own notes' });

    const res = await api().post(`/api/ai/${p.id}/generate-notes`).set(u.auth);
    assert.equal(res.status, 200);
    assert.match(res.body.aiNotes, /Study notes/);

    const notes = await Notes.findOne({ paperId: p.id });
    assert.equal(notes.content, 'my own notes');
    assert.match(notes.aiNotes.content, /Study notes/);
  });

  test('compare: works, rejects same paper / invalid ids / foreign / unfinished papers', async () => {
    const u = await registerUser();
    const other = await registerUser();
    const a = await readyPaper(u, 'sample.pdf', 'A');
    const b = await readyPaper(u, 'sample.pdf', 'B');
    const foreign = await readyPaper(other);

    const ok = await api().post('/api/ai/compare').set(u.auth).send({ paper1Id: a.id, paper2Id: b.id });
    assert.equal(ok.status, 200);
    assert.deepEqual([ok.body.paper1.title, ok.body.paper2.title], ['A', 'B']);
    assert.match(ok.body.comparison, /Paper 1/);

    assert.equal((await api().post('/api/ai/compare').set(u.auth).send({ paper1Id: a.id, paper2Id: a.id })).status, 400);
    assert.equal((await api().post('/api/ai/compare').set(u.auth).send({ paper1Id: a.id, paper2Id: 'x' })).status, 400);
    assert.equal((await api().post('/api/ai/compare').set(u.auth).send({ paper1Id: a.id, paper2Id: foreign.id })).status, 404);
    assert.equal((await api().post('/api/ai/compare').set(u.auth).send({})).status, 400);
  });
});
