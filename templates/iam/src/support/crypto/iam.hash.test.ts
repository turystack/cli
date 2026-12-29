import { describe, expect, it } from 'vitest'

import { hash, verify } from '@/support/crypto/iam.hash.js'

describe('hash and verify', () => {
  it('accepts the secret the hash was made from, and no other', async () => {
    const stored = await hash('correct horse')

    expect(await verify('correct horse', stored)).toBe(true)
    expect(await verify('correct horsf', stored)).toBe(false)
  })

  it('salts every hash, so one secret never hashes the same twice', async () => {
    expect(await hash('correct horse')).not.toBe(await hash('correct horse'))
  })

  it.each([
    [
      'no hash at all',
      null,
    ],
    [
      'a hash with no salt',
      ':abcd',
    ],
    [
      'a hash with no key',
      'abcd:',
    ],
    [
      'a key of another length',
      'abcd:abcd',
    ],
  ])('refuses against %s', async (_case, stored) => {
    expect(await verify('correct horse', stored)).toBe(false)
  })
})
