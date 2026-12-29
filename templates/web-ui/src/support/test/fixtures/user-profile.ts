// turystack:if sign_in_social
import type { UserProfile, UserSocialIdentity } from '@/register.js'
// turystack:else
import type { UserProfile } from '@/register.js'
// turystack:end

/**
 * The signed-in person, in the least shape the pieces read (`BaseProfile`):
 * the package registers no app's types, so its specs hand over only what a
 * piece may rely on.
 */
export function makeUserProfile(
  overrides: Partial<UserProfile['user']> = {},
): UserProfile {
  return {
    // turystack:if company
    organization: {
      name: 'Ribeiro Turismo',
      slug: 'ribeiro-turismo',
    },
    // turystack:end
    permissions: [],
    role: {
      // turystack:if company
      key: 'owner',
      name: 'Owner',
      // turystack:else
      key: 'operator',
      name: 'Operator',
      // turystack:end
    },
    user: {
      avatar_url: null,
      // turystack:if email
      email: 'ana@acme.test',
      email_verified: true,
      // turystack:end
// turystack:if sign_in_password
      has_password: true,
// turystack:end
      locale: '__BASE_LOCALE__',
      name: 'Ana Ribeiro',
      // turystack:if phone_required
      phone: '+5511998877665',
      // turystack:if phone_proof
      phone_verified: true,
      // turystack:else
      phone_verified: false,
      // turystack:end
      // turystack:end
      // turystack:if phone && !phone_required
      phone: null,
      phone_verified: false,
      // turystack:end
      // turystack:if sign_in_social
      social_identities: [],
      // turystack:end
      time_zone: 'UTC',
      ...overrides,
    },
  }
}
// turystack:if sign_in_social

/** A provider account linked to the person's, which they may unlink unless a case says no. */
export function makeUserSocialIdentity(
  overrides: Partial<UserSocialIdentity> = {},
): UserSocialIdentity {
  return {
    can: {
      unlink: {
        allowed: true,
        reason: null,
      },
    },
    created_at: '2026-09-03T11:02:47.000Z',
    provider: '__SOCIAL_PROVIDER__',
    provider_email: 'ana@provider.test',
    user_social_identity_id: 'usi_00UTbTGAT02vptbQdLyYx7M8',
    ...overrides,
  }
}
// turystack:end
