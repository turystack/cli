import type { ApplicationCodeDispatch } from '@/ui/application-code-verification/application-code-verification.types.js'

/** What the API answers when a code goes out: another may be asked in a minute. */
export function makeCodeDispatch(): ApplicationCodeDispatch {
  return {
    resend_available_at: new Date(Date.now() + 60_000).toISOString(),
  }
}
