// turystack:file-if notice_in_app
import type { DataOutcome } from '@turystack/react-hooks'

/**
 * The outcome of a reading that repeats, without the veil of a refresh: what is
 * on screen still reads and clicks while the new one arrives.
 */
export function quietly<TData>(
  outcome: DataOutcome<TData>,
): DataOutcome<TData> {
  return outcome.status === 'success' && outcome.refreshing
    ? {
        ...outcome,
        refreshing: false,
      }
    : outcome
}
