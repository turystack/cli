import { describe, expect, it } from 'vitest'

import { slug } from './slug'

describe('slug', () => {
  it('writes an identifier as an address', () => {
    expect(slug('invitation_created')).toBe('invitation-created')
    expect(slug('userEmailChanged')).toBe('user-email-changed')
  })
})
