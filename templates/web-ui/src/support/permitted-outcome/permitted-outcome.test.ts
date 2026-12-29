import type { DataOutcome } from '@turystack/react-hooks'
import { describe, expect, it, vi } from 'vitest'

import { permittedOutcomeOf } from '@/support/permitted-outcome/permitted-outcome.js'

const WAITING: DataOutcome<string> = {
  retry: vi.fn(),
  status: 'pending',
}

describe('permittedOutcomeOf', () => {
  it('answers the refusal with its reason, never a wait for the read not sent @denial-visible', () => {
    expect(
      permittedOutcomeOf(
        {
          reason: 'No access',
        },
        WAITING,
      ),
    ).toEqual({
      reason: 'No access',
      retry: WAITING.retry,
      status: 'denied',
    })
  })

  it('leaves the read as it is while nothing is refused', () => {
    expect(permittedOutcomeOf({}, WAITING)).toBe(WAITING)
  })
})
