import type { ReaderOf } from '@turystack/nestjs-context'
import { defineReaders, type PrefixedId } from '@turystack/nestjs-database'

import { tables } from '__SCOPE__/database'

/**
 * The person: every reader sees the row, because who is on the team, who invited
 * and who acted shows up wherever people are named. What leaves the row is what
 * each read picks in `columns` — never a credential. The public reads it to
 * sign in, where the credential is what proves who asks.
 */
export const iamUserReaders = defineReaders(tables.iam_user, {
  operator: () => undefined,
  person: () => undefined,
  public: () => undefined,
  system: () => undefined,
})

export type IamUserReader = ReaderOf<
  'operator' | 'person' | 'public' | 'system'
>

/** The role a person holds: a person sees their own, the team everyone's. */
export const iamUserRoleReaders = defineReaders(tables.iam_user_role, {
  operator: () => undefined,
  person: (fields, reader, { eq }) =>
    eq(fields.user_id, reader.user_id as PrefixedId<'usr'>),
  system: () => undefined,
})

export type IamUserRoleReader = ReaderOf<'operator' | 'person' | 'system'>

/** The invitation to the team: a person sees the ones they accepted. */
export const iamInvitationReaders = defineReaders(tables.iam_invitation, {
  operator: () => undefined,
  person: (fields, reader, { eq }) =>
    eq(fields.user_id, reader.user_id as PrefixedId<'usr'>),
  system: () => undefined,
})

export type IamInvitationReader = ReaderOf<'operator' | 'person' | 'system'>

/** The role: a person sees the ones they hold. */
export const iamRoleReaders = defineReaders(tables.iam_role, {
  operator: () => undefined,
  person: (_fields, reader, { related }) =>
    related.user_roles.some((userRole, { eq }) =>
      eq(userRole.user_id, reader.user_id as PrefixedId<'usr'>),
    ),
  system: () => undefined,
})

export type IamRoleReader = ReaderOf<'operator' | 'person' | 'system'>

/** The permission is the platform's catalogue: every signed-in reader reads it whole. */
export const iamPermissionReaders = defineReaders(tables.iam_permission, {
  operator: () => undefined,
  person: () => undefined,
  system: () => undefined,
})

export type IamPermissionReader = ReaderOf<'operator' | 'person' | 'system'>

/** The session: a person sees their own. */
export const iamSessionReaders = defineReaders(tables.iam_session, {
  operator: () => undefined,
  person: (fields, reader, { eq }) =>
    eq(fields.user_id, reader.user_id as PrefixedId<'usr'>),
  system: () => undefined,
})

export type IamSessionReader = ReaderOf<'operator' | 'person' | 'system'>

/**
 * The code: a person sees their own. The codes of who has no session yet —
 * signing in, signing up, accepting an invitation — are read by the
 * system, which checks the code before it knows who asks.
 */
export const iamOtpReaders = defineReaders(tables.iam_otp, {
  person: (fields, reader, { eq }) =>
    eq(fields.user_id, reader.user_id as PrefixedId<'usr'>),
  system: () => undefined,
})

export type IamOtpReader = ReaderOf<'person' | 'system'>


// turystack:if sign_in_social
/**
 * The social sign-in linked to an account: a person sees only their own; the
 * system reads any while it checks the provider, before it knows who signs in.
 */
export const iamUserSocialIdentityReaders = defineReaders(
  tables.iam_user_social_identity,
  {
    operator: () => undefined,
    person: (fields, reader, { eq }) =>
      eq(fields.user_id, reader.user_id as PrefixedId<'usr'>),
    system: () => undefined,
  },
)

export type IamUserSocialIdentityReader = ReaderOf<'operator' | 'person' | 'system'>
// turystack:end
