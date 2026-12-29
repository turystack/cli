// turystack:if audit
import type { HistoryAction } from '@/features/history/support/history/history.types.js'
// turystack:end
import type { ApplicationLocale } from '@/support/application-locales/application-locales.constants.js'

/**
 * What each app tells this package about its own API, the way TanStack Router
 * learns an app's routes: the types its SDK generated, registered once.
 *
 * ```ts
 * // apps/<app>/src/support/web-ui-register/web-ui-register.types.ts
 * declare module '__SCOPE__/web-ui' {
 *   interface Register {
 *     profile: Profile
 *     session: Session
 *   }
 * }
 * ```
 *
 * The pieces then take and hand back the app's own types, and none is
 * restated here: this package declares only the least it reads
 * (`BaseProfile`, `BaseSession`). A registered type missing one of those
 * fields resolves to `RegisteredTypeMismatch`, so the app's `tsc` fails where
 * it hands the piece its data.
 */
export interface Register extends Registration {}

/** The names an app may register a type under; none is registered until it does. */
type Registration = Partial<Record<'profile' | 'session', unknown>>

/** What a registered type lacks of what this package reads. */
export type RegisteredTypeMismatch<Key extends string> = {
  'the type registered for this key lacks a field __SCOPE__/web-ui reads': Key
}

type Registered<Key extends string, Base> =
  Register extends Record<Key, infer Type>
    ? Type extends Base
      ? Type
      : RegisteredTypeMismatch<Key>
    : Base

/** The least of the signed-in person's profile the account pieces read. */
export type BaseProfile = {
  // turystack:if company
  organization: {
    name: string
    slug: string
  } | null
  // turystack:end
  permissions: string[]
  role: Pick<BaseRole, 'key' | 'name'> | null
  user: {
    /** The address of the person's photo; `null` where they have none. */
    avatar_url: string | null
    // turystack:if email
    // turystack:if email_required
    email: string
    // turystack:else
    email: string | null
    // turystack:end
    email_verified: boolean
    // turystack:end
// turystack:if sign_in_password
    has_password: boolean
// turystack:end
    locale: string
    name: string
    // turystack:if phone
    // turystack:if phone_required
    phone: string
    // turystack:else
    phone: string | null
    // turystack:end
    phone_verified: boolean
    // turystack:end
    // turystack:if sign_in_social
    social_identities: BaseSocialIdentity[]
    // turystack:end
    time_zone: string
  }
}

// turystack:if sign_in_social
/** The providers a person signs in with here. */
export type UserSocialProvider =
  // turystack:if sign_in_apple
  | 'apple'
  // turystack:end
  // turystack:if sign_in_facebook
  | 'facebook'
  // turystack:end
  // turystack:if sign_in_google
  | 'google'
  // turystack:end
  // turystack:if sign_in_microsoft
  | 'microsoft'
  // turystack:end

/** The least of a provider account linked to the person's the profile reads. */
export type BaseSocialIdentity = {
  /** Whether it may be unlinked, and the code of what forbids it. */
  can: {
    unlink: {
      allowed: boolean
      reason: string | null
    }
  }
  created_at: string
  provider: UserSocialProvider
  provider_email: string | null
  user_social_identity_id: string
}

// turystack:end
/**
 * The least of a role the pieces that show one read: its key, which names a
 * shipped role's words in the catalogue, and the name and description the API
 * sent.
 */
export type BaseRole = {
  description: string | null
  key: string
  name: string
}

/**
 * The least of a permission the pieces that describe one read: its key, which
 * names a shipped permission's words in the catalogue, the group the role
 * editor shows it under, and the title and description the API sent.
 */
export type BasePermission = {
  description: string
  group: string
  /** Every role gives it: no choice of a role. */
  is_always_granted?: boolean
  key: string
  title: string
}

/** The least of one of the person's sessions the session list reads. */
export type BaseSession = {
  current: boolean
  device: string | null
  last_used_at: string
  location: string | null
  method: string
  session_id: string
}

// turystack:if audit
/** The least of an action of the history the pieces that show one read. */
export type BaseAuditEvent = {
  action: HistoryAction
  actor: {
    name: string
  } | null
  actor_kind: string
  changes: Record<
    string,
    {
      after?: unknown
      before?: unknown
    }
  >
  client: string | null
  ip_address: string | null
  occurred_at: string
  subject: Record<string, unknown>
  user_agent: string | null
}

// turystack:end
/** The signed-in person's profile, as the app registered it. */
export type UserProfile = Registered<'profile', BaseProfile>

// turystack:if sign_in_social
/** A provider account linked to the person's, as the app registered the profile. */
export type UserSocialIdentity =
  UserProfile['user']['social_identities'][number]

// turystack:end
/** One of the person's sessions, as the app registered it. */
export type UserSession = Registered<'session', BaseSession>

/**
 * What the events hand the app: the inputs of its own SDK's calls, in the
 * shape every audience's contract shares. The app's `tsc` checks each one
 * against its SDK where it passes it on.
 */
export type UserProfileChange = {
  /** The key of a photo the storage took; `null` removes the one there is. */
  avatar_url?: string | null
  // turystack:if email && !email_proof
  // turystack:if email_required
  email?: string
  // turystack:else
  /** `null` removes it. */
  email?: string | null
  // turystack:end
  // turystack:end
  locale?: ApplicationLocale
  name?: string
  // turystack:if phone && !phone_proof
  // turystack:if phone_required
  phone?: string
  // turystack:else
  /** `null` removes it. */
  phone?: string | null
  // turystack:end
  // turystack:end
  time_zone?: string
}

// turystack:if email_verification
// turystack:if phone
/** E-mail only: a phone is proved as it is entered. */
// turystack:else
/** E-mail only: a phone is verified once an SMS channel exists. */
// turystack:end
export type UserContactChannel = 'email'

export type UserContactCodeRequest = {
  channel: UserContactChannel
}

export type UserContactCodeCheck = {
  channel: UserContactChannel
  code: string
}

// turystack:end
// turystack:if email_proof
/** The new address a change of e-mail sends its code to. */
export type UserEmailChangeRequest = {
  email: string
}

/** The code that proves the new address, and the address it went to. */
export type UserEmailChangeConfirmation = {
  code: string
  email: string
}

// turystack:end
// turystack:if phone_proof
/** The new number a change of phone sends its code to. */
export type UserPhoneChangeRequest = {
  phone: string
}

/** The code that proves the new number, and the number it went to. */
export type UserPhoneChangeConfirmation = {
  code: string
  phone: string
}

// turystack:end
// turystack:if sign_in_password
/** No current password when the account has none. */
export type UserPasswordChange = {
  current_password?: string
  password: string
}

// turystack:end
/** How many sessions signing the others out ended. */
export type UserOtherSessionsRevocation = {
  revoked: number
}
