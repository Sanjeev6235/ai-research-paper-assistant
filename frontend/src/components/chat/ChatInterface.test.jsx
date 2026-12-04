import { describe, test, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ChatInterface from './ChatInterface';

vi.mock('react-hot-toast', () => ({ default: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }) }));
vi.mock('../../services/paperService', () => ({
  chatService: {
    getSessions: vi.fn().mockResolvedValue({ data: { chats: [] } }),
    getById: vi.fn(), delete: vi.fn()
  }
}));
import toast from 'react-hot-toast';

const sseStream = (parts) => {
  const enc = new TextEncoder();
  return new ReadableStream({
    start(c) { parts.forEach((p) => c.enqueue(enc.encode(p))); c.close(); }
  });
};
const okResponse = (parts) => ({ ok: true, status: 200, body: sseStream(parts) });
const ev = (o) => `data: ${JSON.stringify(o)}\n\n`;

const ask = async (text) => {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText(/ask a question/i), text);
  await user.click(screen.getByLabelText(/send message/i));
};

describe('ChatInterface', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.setItem('auth-storage', JSON.stringify({ state: { token: 'tok' } }));
  });

  test('streams an answer even when events are split across network reads, shows sources', async () => {
    const full = ev({ type: 'chatId', chatId: 'c1' }) + ev({ type: 'chunk', content: 'Hello ' }) + ev({ type: 'chunk', content: 'world' })
      + ev({ type: 'done', sources: [{ chunkIndex: 2, text: 'src', relevanceScore: 1 }], chatId: 'c1' });
    const cut = Math.floor(full.length / 2) + 3; // split mid-event
    global.fetch = vi.fn().mockResolvedValue(okResponse([full.slice(0, cut), full.slice(cut)]));

    render(<ChatInterface paperId="p1" />);
    await ask('What is this?');

    expect(await screen.findByText('Hello world')).toBeInTheDocument();
    expect(screen.getByText('What is this?')).toBeInTheDocument();
    expect(screen.getByText(/Source 3/)).toBeInTheDocument();

    const [url, init] = global.fetch.mock.calls[0];
    expect(url).toBe('/api/ai/p1/chat');
    expect(init.headers.Authorization).toBe('Bearer tok');
    expect(JSON.parse(init.body)).toMatchObject({ question: 'What is this?', chatId: null });
  });

  test('a follow-up message reuses the chat id returned by the server', async () => {
    global.fetch = vi.fn()
      .mockResolvedValueOnce(okResponse([ev({ type: 'chatId', chatId: 'c9' }) + ev({ type: 'chunk', content: 'One' }) + ev({ type: 'done', sources: [] })]))
      .mockResolvedValueOnce(okResponse([ev({ type: 'chunk', content: 'Two' }) + ev({ type: 'done', sources: [] })]));
    render(<ChatInterface paperId="p1" />);
    await ask('first');
    await screen.findByText('One');
    await ask('second');
    await screen.findByText('Two');
    expect(JSON.parse(global.fetch.mock.calls[1][1].body).chatId).toBe('c9');
  });

  test('server-sent error events are shown (not swallowed) and the question is restored for retry', async () => {
    global.fetch = vi.fn().mockResolvedValue(okResponse([ev({ type: 'chatId', chatId: 'c1' }) + ev({ type: 'error', message: 'The AI provider is rate-limiting requests.' })]));
    render(<ChatInterface paperId="p1" />);
    await ask('retry me');

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('The AI provider is rate-limiting requests.'));
    expect(screen.queryByText('retry me', { selector: '.ai-prose' })).not.toBeInTheDocument();
    expect(screen.getByLabelText(/ask a question/i)).toHaveValue('retry me');
  });

  test('HTTP errors surface the API message', async () => {
    global.fetch = vi.fn().mockResolvedValue({ ok: false, status: 400, json: async () => ({ error: 'Paper still processing' }) });
    render(<ChatInterface paperId="p1" />);
    await ask('hi');
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Paper still processing'));
  });

  test('Stop aborts the request without an error toast', async () => {
    let signal;
    global.fetch = vi.fn((url, init) => {
      signal = init.signal;
      return new Promise((_, reject) => init.signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' }))));
    });
    render(<ChatInterface paperId="p1" />);
    await ask('long one');
    const user = userEvent.setup();
    await user.click(await screen.findByLabelText(/stop generating/i));
    await waitFor(() => expect(signal.aborted).toBe(true));
    expect(toast.error).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByLabelText(/send message/i)).toBeInTheDocument());
  });
});
