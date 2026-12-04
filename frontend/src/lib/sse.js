/**
 * Incremental Server-Sent-Events parser. Network reads can split an event anywhere (even mid-JSON or
 * mid-UTF-8 character), so we buffer until a blank line terminates the event.
 */
export function createSSEParser(onEvent) {
  const decoder = new TextDecoder();
  let buffer = '';

  const dispatch = (block) => {
    const data = block
      .split('\n')
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice(5).replace(/^ /, ''))
      .join('\n');
    if (!data) return;
    try {
      onEvent(JSON.parse(data));
    } catch {
      /* ignore malformed event */
    }
  };

  return {
    push(chunk) {
      buffer += typeof chunk === 'string' ? chunk : decoder.decode(chunk, { stream: true });
      buffer = buffer.replace(/\r\n/g, '\n');
      const blocks = buffer.split('\n\n');
      buffer = blocks.pop();
      blocks.forEach(dispatch);
    },
    flush() {
      if (buffer.trim()) dispatch(buffer);
      buffer = '';
    }
  };
}
