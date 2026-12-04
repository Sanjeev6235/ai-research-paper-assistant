import { describe, test, expect } from 'vitest';
import { createSSEParser } from './sse';

const collect = () => {
  const events = [];
  return { events, parser: createSSEParser((e) => events.push(e)) };
};

describe('createSSEParser', () => {
  test('parses multiple events in one chunk', () => {
    const { events, parser } = collect();
    parser.push('data: {"type":"a"}\n\ndata: {"type":"b"}\n\n');
    expect(events).toEqual([{ type: 'a' }, { type: 'b' }]);
  });

  test('reassembles an event split mid-JSON across reads', () => {
    const { events, parser } = collect();
    parser.push('data: {"type":"chunk","con');
    expect(events).toEqual([]);
    parser.push('tent":"hello"}\n');
    parser.push('\n');
    expect(events).toEqual([{ type: 'chunk', content: 'hello' }]);
  });

  test('handles a multi-byte character split across byte chunks', () => {
    const { events, parser } = collect();
    const bytes = new TextEncoder().encode('data: {"content":"héllo ✓"}\n\n');
    for (let i = 0; i < bytes.length; i += 3) parser.push(bytes.slice(i, i + 3));
    expect(events).toEqual([{ content: 'héllo ✓' }]);
  });

  test('supports CRLF and ignores comments, malformed JSON and empty data', () => {
    const { events, parser } = collect();
    parser.push(': keep-alive\n\ndata: {oops\n\ndata:\n\ndata: {"ok":1}\r\n\r\n');
    expect(events).toEqual([{ ok: 1 }]);
  });

  test('flush emits a trailing event without a terminating blank line', () => {
    const { events, parser } = collect();
    parser.push('data: {"done":true}');
    expect(events).toEqual([]);
    parser.flush();
    expect(events).toEqual([{ done: true }]);
  });
});
