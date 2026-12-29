import { describe, expect, it } from 'vitest'

import { violatesForeignKey } from '@/support/foreign-key-violation.js'

function refused(code: string): Error {
  return Object.assign(new Error('refused'), {
    code,
  })
}

describe('violatesForeignKey', () => {
  it('knows the refusal, however deep it was wrapped', () => {
    expect(violatesForeignKey(refused('23503'))).toBe(true)
    expect(
      violatesForeignKey(
        new Error('Failed query', {
          cause: refused('23503'),
        }),
      ),
    ).toBe(true)
  })

  it('is no other failure', () => {
    expect(violatesForeignKey(refused('23505'))).toBe(false)
    expect(violatesForeignKey(new Error('timeout'))).toBe(false)
    expect(violatesForeignKey(undefined)).toBe(false)
  })
})
