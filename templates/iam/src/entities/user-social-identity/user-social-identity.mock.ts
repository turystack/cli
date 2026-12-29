// turystack:file-if sign_in_social
import type { z } from 'zod'

import { UserSocialIdentity } from '@/entities/user-social-identity/user-social-identity.entity.js'
import type { userSocialIdentitySchema } from '@/entities/user-social-identity/user-social-identity.schema.js'
import type { UserSocialIdentityProfile } from '@/entities/user-social-identity/user-social-identity.types.js'

export function mockUserSocialIdentity(
  overrides: Partial<z.infer<typeof userSocialIdentitySchema>> = {},
): UserSocialIdentity {
  return new UserSocialIdentity({
    created_at: new Date('2026-09-03T11:02:47.000Z'),
    last_used_at: null,
    provider: '__SOCIAL_PROVIDER__',
    provider_email: 'ana@acme.test',
    provider_user_id: '104729183746501928374',
    user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
    user_social_identity_id: 'usi_00UTbTGAT02vptbQdLyYx7M8',
    ...overrides,
  })
}

// Who a provider says a person is, vouching for the address.
export function mockUserSocialIdentityProfile(
  email: string,
  name = 'Ana Ribeiro',
): UserSocialIdentityProfile {
  return {
    email,
    email_verified: true,
    id: `subject-of-${email}`,
    name,
    provider: '__SOCIAL_PROVIDER__',
  }
}
