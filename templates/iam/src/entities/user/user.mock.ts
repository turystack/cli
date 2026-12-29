import type { z } from 'zod'

import { User } from '@/entities/user/user.entity.js'
import type { userSchema } from '@/entities/user/user.schema.js'

// turystack:if phone_required || phone_proof
// Always the same number for the same address, so a case names a person once.
export function mockPhoneOf(email: string): string {
  const digits = [
    ...email,
  ].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 100_000_000, 7)

  return `+55119${String(digits).padStart(8, '0')}`
}

// turystack:end
// The contacts an account cannot be without.
export function mockUserContacts(email: string) {
  return {
// turystack:if email_required
    email,
// turystack:end
// turystack:if phone_required
    phone: mockPhoneOf(email),
// turystack:end
  }
}

// The contact the person says whose account it is by.
export function mockUserContact(email: string): string {
// turystack:if identify_phone && !identify_email || sign_up_phone_code && !identify_email || sign_up_phone_code && identify_phone || phone_proof && !email_proof
  return mockPhoneOf(email)
// turystack:else
  return email
// turystack:end
}

export function mockUserIdentifier(email: string) {
  return {
// turystack:if phone_proof
    identifier: mockUserContact(email),
// turystack:else
    email: mockUserContact(email),
// turystack:end
  }
}

// The contacts of who opens an account.
export function mockSignUpContacts(email: string) {
  return {
    ...mockUserContacts(email),
// turystack:if sign_up_email_code
    email_code: '482913',
// turystack:end
// turystack:if sign_up_phone_code
    phone_code: '482913',
// turystack:end
  }
}

export function mockUser(
  overrides: Partial<z.infer<typeof userSchema>> = {},
): User {
  return new User({
    avatar_url: null,
    created_at: new Date('2026-09-01T14:20:02.000Z'),
// turystack:if email
    email: 'ana@acme.test',
    email_verified_at: null,
// turystack:end
// turystack:if sign_in_password
    failed_sign_in_attempts: 0,
// turystack:end
    last_signed_in_at: null,
    locale: 'en',
    name: 'Ana Ribeiro',
// turystack:if sign_in_password
    password_changed_at: null,
    password_hash: null,
// turystack:end
// turystack:if phone_required
    phone: '+5511998877665',
// turystack:end
// turystack:if phone && !phone_required
    phone: null,
// turystack:end
// turystack:if phone
    phone_verified_at: null,
// turystack:end
// turystack:if sign_in_password
    sign_in_unlocks_at: null,
// turystack:end
    time_zone: 'UTC',
    user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
    updated_at: new Date('2026-09-01T14:20:02.000Z'),
    ...overrides,
  })
}
