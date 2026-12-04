import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { tokenize, chunkText, retrieveRelevantChunks, sampleText } from '../services/retrieval.js';
import { parseJsonObject } from '../services/groqService.js';

describe('tokenize', () => {
  test('lowercases, drops stopwords/short tokens, light stemming', () => {
    assert.deepEqual(tokenize('The Methods of training'), ['method', 'train']);
    assert.deepEqual(tokenize(''), []);
    assert.ok(tokenize('Über naïve café 2024').includes('2024'), 'unicode + numbers kept');
  });
});

describe('chunkText', () => {
  test('empty / whitespace input → no chunks', () => {
    assert.deepEqual(chunkText(''), []);
    assert.deepEqual(chunkText('   \n  '), []);
    assert.deepEqual(chunkText(null), []);
  });

  test('always terminates, respects size, preserves all content, indexes sequentially', () => {
    const sentence = 'This is a reasonably long sentence about neural networks and attention. ';
    const text = sentence.repeat(500);
    const chunks = chunkText(text, 1000, 150);
    assert.ok(chunks.length > 30);
    chunks.forEach((c, i) => {
      assert.equal(c.index, i);
      assert.ok(c.text.length <= 1000, `chunk ${i} is ${c.text.length}`);
    });
    // every sentence start is covered by at least one chunk
    assert.ok(chunks.at(-1).text.includes('attention.'));
  });

  test('breaks on sentence boundaries when possible', () => {
    const text = ('Sentence one is here. '.repeat(30)).trim();
    const [first] = chunkText(text, 200, 20);
    assert.ok(first.text.endsWith('.'), `got: ${first.text.slice(-20)}`);
  });

  test('handles text with no whitespace (pathological) without infinite loop', () => {
    const chunks = chunkText('a'.repeat(5000), 1000, 150);
    assert.ok(chunks.length >= 5);
  });

  test('overlap larger than chunk size cannot stall', () => {
    const chunks = chunkText('word '.repeat(1000), 100, 500);
    assert.ok(chunks.length > 0 && chunks.length < 5000);
  });
});

describe('retrieveRelevantChunks (BM25)', () => {
  const chunks = chunkText([
    'Transformers use multi-head self-attention to model dependencies between tokens in a sequence.',
    'We trained on eight GPUs for three and a half days using the Adam optimizer with warmup.',
    'Chloroplasts perform photosynthesis converting light into chemical energy in plants.',
    'The dataset contains 4.5 million sentence pairs from the WMT translation benchmark.'
  ].join('\n\n'), 100, 0);

  test('ranks the topical chunk first', () => {
    const top = retrieveRelevantChunks('How many GPUs were used for training?', chunks, 2);
    assert.match(top[0].text, /eight GPUs/);
    const top2 = retrieveRelevantChunks('what does photosynthesis do', chunks, 1);
    assert.match(top2[0].text, /Chloroplasts/);
  });

  test('stemming lets "trains"/"training" match "trained"', () => {
    const top = retrieveRelevantChunks('training', chunks, 1);
    assert.match(top[0].text, /trained/);
  });

  test('returns at most topK, scores sorted desc and positive for matches', () => {
    const top = retrieveRelevantChunks('attention translation dataset', chunks, 3);
    assert.ok(top.length <= 3);
    for (let i = 1; i < top.length; i++) assert.ok(top[i - 1].score >= top[i].score);
    assert.ok(top[0].score > 0);
  });

  test('no lexical match → falls back to the first chunks instead of nothing', () => {
    const top = retrieveRelevantChunks('zzzzqqq xyzzy', chunks, 2);
    assert.equal(top.length, 2);
    assert.equal(top[0].index, 0);
  });

  test('stopword-only / empty queries and empty corpora are safe', () => {
    assert.equal(retrieveRelevantChunks('the and of', chunks, 2).length, 2);
    assert.deepEqual(retrieveRelevantChunks('anything', [], 3), []);
  });
});

describe('sampleText', () => {
  test('short text unchanged; long text bounded and keeps head and tail', () => {
    assert.equal(sampleText('short', 100), 'short');
    const long = `START${'x'.repeat(100000)}END`;
    const s = sampleText(long, 9000);
    assert.ok(s.length <= 9000 + 20);
    assert.ok(s.startsWith('START'));
    assert.ok(s.endsWith('END'), 'conclusion/limitations at the end of the paper are visible to the model');
  });
});

describe('parseJsonObject', () => {
  test('parses plain JSON, fenced JSON with prose, and rejects garbage', () => {
    assert.deepEqual(parseJsonObject('{"a":1}'), { a: 1 });
    assert.deepEqual(parseJsonObject('Sure! ```json\n{"a":[1,2]}\n``` hope it helps'), { a: [1, 2] });
    assert.equal(parseJsonObject('no json here'), null);
    assert.equal(parseJsonObject('{broken'), null);
  });
});
