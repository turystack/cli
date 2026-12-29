import { describe, expect, it, vi } from 'vitest'

import { apiFailure, renderHookWithProviders } from '@turystack/react-testing'

import { useKeptDataOutcome } from '@/hooks/use-kept-data-outcome/use-kept-data-outcome.js'

function outcomeOf(data: string | undefined, error: unknown) {
  const { result } = renderHookWithProviders(() =>
    useKeptDataOutcome<string>({
      query: {
        data,
        error,
        isFetching: false,
        isPending: false,
        refetch: vi.fn(),
      },
    }),
  )

  return result.current
}

describe('useKeptDataOutcome', () => {
  it('keeps what was read when a later read fails', () => {
    expect(
      outcomeOf('Ana', apiFailure(503, 'SERVICE_UNAVAILABLE', 'Unavailable')),
    ).toMatchObject({
      data: 'Ana',
      status: 'success',
    })
  })

  it('takes a refusal of a later read as the outcome', () => {
    expect(
      outcomeOf('Ana', apiFailure(403, 'iam.out_of_scope', 'Out of scope'))
        .status,
    ).not.toBe('success')
  })

  it('says the failure when nothing was read yet', () => {
    expect(outcomeOf(undefined, new Error('offline')).status).toBe('error')
  })
})
