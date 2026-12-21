/** Bounds headers and body, including transports which ignore abort. */
export async function boundedFetch(input: RequestInfo | URL, init: RequestInit = {}, timeoutMs = 12_000, transport: typeof fetch = fetch): Promise<Response> {
  const controller = new AbortController();
  const outer = init.signal ?? (input instanceof Request ? input.signal : undefined);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let abort: () => void = () => {};
  const cancelled = new Promise<never>((_, reject) => {
    abort = () => { controller.abort(); reject(new DOMException('Request aborted', 'AbortError')); };
    if (outer?.aborted) abort();
    else outer?.addEventListener('abort', abort, { once: true });
    timer = setTimeout(() => { controller.abort(); reject(new DOMException('Request timeout', 'TimeoutError')); }, timeoutMs);
  });
  try {
    if (outer?.aborted) return await cancelled;
    return await Promise.race([cancelled, (async () => {
      const response = await transport(input, { ...init, signal: controller.signal });
      if (response.status === 0 || [204, 205, 304].includes(response.status) || init.method?.toUpperCase() === 'HEAD') return response;
      const bytes = await response.arrayBuffer();
      const headers = new Headers(response.headers);
      headers.delete('content-length'); headers.delete('content-encoding');
      return new Response(bytes, { status: response.status, statusText: response.statusText, headers });
    })()]);
  } finally {
    clearTimeout(timer); outer?.removeEventListener('abort', abort);
  }
}
