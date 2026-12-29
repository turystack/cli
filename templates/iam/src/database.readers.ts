import type { ReaderOf } from '@turystack/nestjs-context'
import { defineReaders, type PrefixedId } from '@turystack/nestjs-database'

import { tables } from '__SCOPE__/database'

/**
 * The organization: the team sees only the one it acts for, any other answers as
 * missing; a person sees any, because it is what they pick when signing in or
 * switching — the list of their own filters by membership in the read itself.
 */
export const iamOrganizationReaders = defineReaders(tables.iam_organization, {
  operator: () => undefined,
  person: () => undefined,
  system: () => undefined,
  team: (fields, reader, { eq }) =>
    eq(fields.organization_id, reader.organization_id as PrefixedId<'org'>),
})

export type IamOrganizationReader = ReaderOf<
  'operator' | 'person' | 'system' | 'team'
>

/**
 * The person: every reader sees the row, because who is a member, who invited
 * and who acted shows up wherever people are named. What leaves the row is what
 * each read picks in `columns` — never a credential. The public reads it to
 * sign in, where the credential is what proves who asks.
 */
export const iamUserReaders = defineReaders(tables.iam_user, {
  operator: () => undefined,
  person: () => undefined,
  public: () => undefined,
  system: () => undefined,
  team: () => undefined,
})

export type IamUserReader = ReaderOf<
  'operator' | 'person' | 'public' | 'system' | 'team'
>

/**
// turystack:if workspaces
 * The membership: the team sees its organization's, the ones of the whole
 * organization and the ones of the workspaces the session reaches; a person,
 * their own.
// turystack:else
 * The membership: the team sees its organization's, a person, their own.
// turystack:end
 */
export const iamMembershipReaders = defineReaders(tables.iam_membership, {
  operator: () => undefined,
  person: (fields, reader, { eq }) =>
    eq(fields.user_id, reader.user_id as PrefixedId<'usr'>),
  system: () => undefined,
  team: (fields, reader, { eq }) =>
    eq(fields.organization_id, reader.organization_id as PrefixedId<'org'>),
})

export type IamMembershipReader = ReaderOf<
  'operator' | 'person' | 'system' | 'team'
>

/**
 * The invitation: the team sees its organization's; a person, the ones they
 * accepted.
 */
export const iamInvitationReaders = defineReaders(tables.iam_invitation, {
  operator: () => undefined,
  person: (fields, reader, { eq }) =>
    eq(fields.user_id, reader.user_id as PrefixedId<'usr'>),
  system: () => undefined,
  team: (fields, reader, { eq }) =>
    eq(fields.organization_id, reader.organization_id as PrefixedId<'org'>),
})

export type IamInvitationReader = ReaderOf<
  'operator' | 'person' | 'system' | 'team'
>

/**
 * The role: the shipped ones, which name no organization, are for everyone;
 * beyond them the team sees its organization's, and a person the ones of the
 * organizations they are a member of.
 */
export const iamRoleReaders = defineReaders(tables.iam_role, {
  operator: () => undefined,
  person: (fields, reader, { isNull, or, related }) =>
    or(
      isNull(fields.organization_id),
      // The membership decides, even in an organization already removed.
      related.organization.some(
        (_organization, { related }) =>
          related.memberships.some((membership, { eq }) =>
            eq(membership.user_id, reader.user_id as PrefixedId<'usr'>),
          ),
        {
          withDeleted: true,
        },
      ),
    ),
  system: () => undefined,
  team: (fields, reader, { eq, isNull, or }) =>
    or(
      isNull(fields.organization_id),
      eq(fields.organization_id, reader.organization_id as PrefixedId<'org'>),
    ),
})

export type IamRoleReader = ReaderOf<'operator' | 'person' | 'system' | 'team'>

/** The permission is the platform's catalogue: every signed-in reader reads it whole. */
export const iamPermissionReaders = defineReaders(tables.iam_permission, {
  operator: () => undefined,
  person: () => undefined,
  system: () => undefined,
  team: () => undefined,
})

export type IamPermissionReader = ReaderOf<
  'operator' | 'person' | 'system' | 'team'
>

/**
 * The session: a person sees their own; the team, the ones acting for its
 * organization, which removing it or a member ends.
 */
export const iamSessionReaders = defineReaders(
  tables.iam_session,
  {
    operator: () => undefined,
    person: (fields, reader, { eq }) =>
      eq(fields.user_id, reader.user_id as PrefixedId<'usr'>),
    system: () => undefined,
    team: (fields, reader, { eq }) =>
      eq(fields.organization_id, reader.organization_id as PrefixedId<'org'>),
  },
// turystack:if workspaces
  // The session's workspace is where it acts, not the scope of its row.
  {
    confineToWorkspace: false,
  },
// turystack:end
)

export type IamSessionReader = ReaderOf<
  'operator' | 'person' | 'system' | 'team'
>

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

// turystack:if workspaces
/**
 * The workspace: the team sees its organization's. A
 * person sees any: the default one is born with the organization, before the
 * membership of who founded it.
 */
export const iamWorkspaceReaders = defineReaders(tables.iam_workspace, {
  operator: () => undefined,
  person: () => undefined,
  system: () => undefined,
  team: (fields, reader, { eq }) =>
    eq(fields.organization_id, reader.organization_id as PrefixedId<'org'>),
},
  // Its own key is not a scope: a session inside one still lists the others to switch to.
  {
    confineToWorkspace: false,
  })

export type IamWorkspaceReader = ReaderOf<
  'operator' | 'person' | 'system' | 'team'
>
// turystack:end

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

export type IamUserSocialIdentityReader = ReaderOf<
  'operator' | 'person' | 'system'
>
// turystack:end
