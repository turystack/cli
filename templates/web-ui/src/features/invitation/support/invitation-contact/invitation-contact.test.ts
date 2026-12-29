// turystack:file-if invite_to_email && invite_to_phone
import { describe, expect, it } from 'vitest'

import { contactOfInvitation } from '@/features/invitation/support/invitation-contact/invitation-contact.js'

describe('contactOfInvitation', () => {
  it('names the address first, and the number where there is no address', () => {
    expect(
      contactOfInvitation({
        email: 'bia@acme.test',
        phone: '+5511998877660',
      }),
    ).toBe('bia@acme.test')
    expect(
      contactOfInvitation({
        email: null,
        phone: '+5511998877660',
      }),
    ).toBe('+5511998877660')
  })
})
