import { describe, expect, it } from 'vitest'

import { apiFailure } from '@turystack/react-testing'

import { retryInstantOf } from './retry-instant'

const NOW = Date.parse('2026-12-08T12:00:00.000Z')

describe('retryInstantOf', () => {
  it('counts the wait a 429 asked for from now', () => {
    expect(
      retryInstantOf(
        apiFailure(429, 'iam.otp_limit_exceeded', 'Too many codes', {
          retry_after: 30,
        }),
        NOW,
      ),
    ).toBe('2026-12-08T12:00:30.000Z')
  })

  it('names no instant when the refusal says nothing about when', () => {
    expect(
      retryInstantOf(apiFailure(401, 'iam.invalid_code', 'Invalid'), NOW),
    ).toBeUndefined()
  })
})
