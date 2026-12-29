import type { DataOutcome } from '@turystack/react-hooks'
import type { ProtectedState } from '@turystack/react-ui'

/**
 * The outcome of a read sent only with its permission (`enabled:
 * permission.enabled`): without it, the refusal and its reason — never the
 * wait for a read nobody sent.
 */
export function permittedOutcomeOf<T>(
  { reason }: Pick<ProtectedState, 'reason'>,
  outcome: DataOutcome<T>,
): DataOutcome<T> {
  return reason === undefined
    ? outcome
    : {
        reason,
        retry: outcome.retry,
        status: 'denied',
      }
}
