import http from 'http';

/**
 * Minimal OpenAI/Groq-compatible chat-completions server. The real groq-sdk talks to it over HTTP,
 * so streaming, JSON mode, retries and error mapping are exercised end-to-end without network access.
 * Magic strings in the last user message trigger failure modes.
 */
export const startFakeGroq = (port = 0) => {
  const requests = [];
  const state = { abortedStreams: 0 };

  const server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => { raw += c; });
    req.on('end', () => {
      if (req.method !== 'POST' || !req.url.endsWith('/chat/completions')) {
        res.writeHead(404).end();
        return;
      }
      const body = JSON.parse(raw);
      requests.push(body);
      const last = body.messages[body.messages.length - 1].content;
      const all = body.messages.map((m) => m.content).join('\n');

      if (last.includes('FORCE_429')) {
        res.writeHead(429, { 'content-type': 'application/json', 'retry-after-ms': '1' });
        res.end(JSON.stringify({ error: { message: 'rate limited' } }));
        return;
      }
      if (last.includes('FORCE_404')) {
        res.writeHead(404, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ error: { message: 'The model `x` does not exist', type: 'invalid_request_error', code: 'model_not_found' } }));
        return;
      }
      if (last.includes('FORCE_401')) {
        res.writeHead(401, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ error: { message: 'bad key' } }));
        return;
      }

      const chunk = (delta, finish = null) =>
        `data: ${JSON.stringify({ id: 'c1', object: 'chat.completion.chunk', model: body.model, choices: [{ index: 0, delta, finish_reason: finish }] })}\n\n`;

      if (body.stream) {
        res.writeHead(200, { 'content-type': 'text/event-stream' });
        const text = last.includes('FORCE_EMPTY') ? '' : 'The paper proposes a transformer with self-attention.';
        const pieces = text ? text.match(/.{1,12}/g) : [];
        let i = 0;
        const delay = last.includes('FORCE_SLOW') ? 150 : 5;
        const tick = setInterval(() => {
          if (i < pieces.length) { res.write(chunk({ content: pieces[i++] })); return; }
          clearInterval(tick);
          res.write(chunk({}, 'stop'));
          res.end('data: [DONE]\n\n');
        }, delay);
        res.on('close', () => {
          clearInterval(tick);
          if (!res.writableEnded) state.abortedStreams += 1;
        });
        return;
      }

      let content;
      if (body.response_format?.type === 'json_object') {
        if (all.includes('"short"')) {
          const eli5 = all.includes('10-year-old');
          content = JSON.stringify({
            short: eli5 ? 'ELI5: it is a smart translator.' : 'A transformer replaces recurrence with attention.',
            detailed: eli5 ? 'Imagine a robot that reads whole sentences at once.' : 'Objective, method, results and significance.'
          });
        } else {
          content = JSON.stringify({
            contributions: ['Self-attention architecture', 'State of the art BLEU'],
            limitations: ['Quadratic memory'],
            futureWork: ['Sparse attention']
          });
        }
      } else if (all.includes('Compare the two')) {
        content = 'Paper 1 and Paper 2 differ in method.';
      } else {
        content = '## Study notes\n- Key concept: attention';
      }
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({
        id: 'c1', object: 'chat.completion', model: body.model,
        choices: [{ index: 0, message: { role: 'assistant', content }, finish_reason: 'stop' }],
        usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 }
      }));
    });
  });

  return new Promise((resolve) => {
    server.listen(port, '127.0.0.1', () => {
      resolve({
        url: `http://127.0.0.1:${server.address().port}`,
        requests,
        state,
        close: () => new Promise((r) => { server.closeAllConnections?.(); server.close(r); })
      });
    });
  });
};
