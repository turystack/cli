import { apiExceptionOf, statusOf } from '@turystack/react-i18n'

/**
 * Where an unexpected failure is reported, for every app of the repository:
 * its code, its status and the kind of thing that failed — never its message,
 * because the message can carry a secret. It is free text nobody here
 * controls: whatever any code or library throws reaches the root boundary,
 * the runtime quotes the input it choked on (`JSON.parse` repeats the text it
 * could not read, a token included), and an API refusal's `message` is
 * whatever the server wrote, an upstream provider's answer included. A vendor
 * SDK is wired here, once, and nowhere else, and receives these fields, never
 * the error itself, which keeps the whole answer of the API.
 */
export function reportError(error: unknown): void {
  const code = apiExceptionOf(error)?.code
  const statusCode = statusOf(error)

  console.error('[report]', {
    code,
    name: error instanceof Error ? error.name : typeof error,
    statusCode,
  })
}
