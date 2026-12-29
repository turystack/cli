/** The key of each POST that has no answer yet, by what it sends. */
const unanswered = new Map<string, string>()

/**
 * The browser's `fetch`, with an `Idempotency-Key` on every POST: the API
 * answers a repeated creation with the first result. A request sent again
 * before its first answer arrived — a double click, a connection that dropped —
 * goes with the same key; once answered, the next one is a new request.
 */
export const idempotentFetch: typeof fetch = async (input, init) => {
  if (init?.method !== 'POST') {
    return fetch(input, init)
  }

  const request = JSON.stringify([
    String(input),
    init.body,
  ])
  const idempotencyKey = unanswered.get(request) ?? crypto.randomUUID()
  const headers = new Headers(init.headers)

  unanswered.set(request, idempotencyKey)
  headers.set('idempotency-key', idempotencyKey)

  const response = await fetch(input, {
    ...init,
    headers,
    // Aborted by the SDK's own timeout, which keeps the key for the next try.
    signal: init.signal,
  })

  unanswered.delete(request)

  return response
}
