import {
  type DataOutcome,
  type UseDataOutcomeOptions,
  useDataOutcome,
} from '@turystack/react-hooks'
import { isUnexpected } from '@turystack/react-i18n'

/**
 * `useDataOutcome` for a read the whole screen stands on, such as the
 * profile, read again in the background: a later read that fails (5xx, no
 * answer) says nothing new, so what was read stays. A refusal (4xx) does, and
 * is the outcome as ever.
 */
export function useKeptDataOutcome<TQuery, TData = TQuery>(
  options: UseDataOutcomeOptions<TQuery, TData>,
): DataOutcome<TData> {
  const { data, error, isFetching, isPending, refetch } = options.query
  const kept = data !== undefined && isUnexpected(error)

  return useDataOutcome<TQuery, TData>({
    ...options,
    query: {
      data,
      error: kept ? undefined : error,
      isFetching,
      isPending,
      refetch,
    },
  })
}
