/**
 * Dependency-free retrieval for RAG: paragraph-aware chunking + BM25 ranking.
 * BM25 is computed at query time from the paper text, so nothing heavy is
 * persisted in MongoDB and results are deterministic and explainable.
 */

const STOPWORDS = new Set((
  'a an and are as at be been but by for from has have he her his i if in into is it its of on or our she so ' +
  'such than that the their them then there these they this to was we were what when where which who why will ' +
  'with would you your can could do does did how not no also may might shall should about above after again all ' +
  'am any because before below between both each few further more most other out over own same some too under ' +
  'until up very while'
).split(' '));

export const tokenize = (text) => {
  const out = [];
  for (const raw of text.toLowerCase().split(/[^\p{L}\p{N}]+/u)) {
    if (raw.length < 2 || STOPWORDS.has(raw)) continue;
    // Very light stemming so "methods"/"method" and "trained"/"training" match.
    let t = raw;
    if (t.length > 4) t = t.replace(/(ing|ed|es|s)$/, '');
    out.push(t);
  }
  return out;
};

/** Split text into ~chunkSize-char chunks on paragraph/sentence boundaries with overlap. */
export const chunkText = (text, chunkSize = 1000, overlap = 150) => {
  const clean = (text || '').replace(/\r/g, '').replace(/[ \t]+/g, ' ').trim();
  if (!clean) return [];
  const chunks = [];
  let start = 0;

  while (start < clean.length) {
    let end = Math.min(start + chunkSize, clean.length);
    if (end < clean.length) {
      // Prefer breaking at a paragraph, then sentence, then whitespace in the last 30% of the window.
      const window = clean.slice(start + Math.floor(chunkSize * 0.7), end);
      const para = window.lastIndexOf('\n\n');
      const sent = Math.max(window.lastIndexOf('. '), window.lastIndexOf('.\n'));
      const space = window.lastIndexOf(' ');
      const offset = para >= 0 ? para + 2 : sent >= 0 ? sent + 2 : space >= 0 ? space + 1 : -1;
      if (offset >= 0) end = start + Math.floor(chunkSize * 0.7) + offset;
    }
    const piece = clean.slice(start, end).trim();
    if (piece.length > 40) {
      chunks.push({ index: chunks.length, text: piece, startChar: start, endChar: end });
    }
    if (end >= clean.length) break;
    start = Math.max(end - overlap, start + 1);
  }
  return chunks;
};

/** Rank chunks against a query with BM25; returns top-K with scores > 0. */
export const retrieveRelevantChunks = (query, chunks, topK = 5, { k1 = 1.5, b = 0.75 } = {}) => {
  const qTerms = [...new Set(tokenize(query))];
  if (!qTerms.length || !chunks.length) return chunks.slice(0, topK).map((c) => ({ ...c, score: 0 }));

  const docs = chunks.map((c) => {
    const tf = new Map();
    const tokens = tokenize(c.text);
    for (const t of tokens) tf.set(t, (tf.get(t) || 0) + 1);
    return { chunk: c, tf, len: tokens.length || 1 };
  });
  const avgLen = docs.reduce((s, d) => s + d.len, 0) / docs.length;
  const N = docs.length;

  const idf = new Map();
  for (const term of qTerms) {
    const df = docs.reduce((n, d) => n + (d.tf.has(term) ? 1 : 0), 0);
    idf.set(term, Math.log(1 + (N - df + 0.5) / (df + 0.5)));
  }

  const scored = docs.map((d) => {
    let score = 0;
    for (const term of qTerms) {
      const f = d.tf.get(term) || 0;
      if (!f) continue;
      score += idf.get(term) * ((f * (k1 + 1)) / (f + k1 * (1 - b + (b * d.len) / avgLen)));
    }
    return { ...d.chunk, score };
  });

  const ranked = scored.filter((c) => c.score > 0).sort((a, b2) => b2.score - a.score).slice(0, topK);
  // Nothing matched lexically (e.g. "summarize this") → fall back to the opening of the paper.
  return ranked.length ? ranked : chunks.slice(0, topK).map((c) => ({ ...c, score: 0 }));
};

/** Evenly sample head/middle/tail of a long text so LLM prompts see the whole paper, not just page 1. */
export const sampleText = (text, maxChars = 9000) => {
  if (!text || text.length <= maxChars) return text || '';
  const head = Math.floor(maxChars * 0.5);
  const mid = Math.floor(maxChars * 0.2);
  const tail = maxChars - head - mid;
  const midStart = Math.floor(text.length / 2 - mid / 2);
  return [
    text.slice(0, head),
    '\n[...]\n',
    text.slice(midStart, midStart + mid),
    '\n[...]\n',
    text.slice(text.length - tail)
  ].join('');
};
