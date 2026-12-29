import { retryAfterOf } from '@turystack/react-i18n'

/** When a refusal says the same action may be tried again (a 429's wait); `undefined` when it says nothing about when. */
export function retryInstantOf(
  error: unknown,
  now: number = Date.now(),
): string | undefined {
  const seconds = retryAfterOf(error, now)

  return seconds === undefined
    ? undefined
    : new Date(now + seconds * 1000).toISOString()
}
