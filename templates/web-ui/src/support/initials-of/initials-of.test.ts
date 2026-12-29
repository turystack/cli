import { describe, expect, it } from 'vitest'

import { initialsOf } from '@/support/initials-of/initials-of.js'

describe('initialsOf', () => {
  it.each([
    [
      'Ana Ribeiro',
      'AR',
    ],
    [
      'ana maria ribeiro',
      'AM',
    ],
    [
      'Ana',
      'AN',
    ],
    [
      '  ',
      '',
    ],
  ])('%j → %j', (name, initials) => {
    expect(initialsOf(name)).toBe(initials)
  })
})
