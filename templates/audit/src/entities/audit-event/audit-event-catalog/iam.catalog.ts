import { defineAuditAction } from '@turystack/nestjs-audit'
import { SYSTEM_ACTOR } from '@turystack/nestjs-events'
import { pick } from '@turystack/utils'

import {
  InvitationClaimed,
  InvitationCreated,
  InvitationRenewed,
  InvitationRevoked,
// turystack:if invite_link
  InvitationVerified,
// turystack:end
  invitationEventDataSchema,
// turystack:if company
  MembershipDeleted,
  MembershipRoleChanged,
  membershipEventDataSchema,
  OrganizationCreated,
  OrganizationDeleted,
  OrganizationReinstated,
  OrganizationSuspended,
  OrganizationUpdated,
  organizationEventDataSchema,
// turystack:end
  OtpCreated,
  otpEventDataSchema,
  RoleCreated,
  RoleDeleted,
  RoleUpdated,
  roleEventDataSchema,
  SessionCreated,
  SessionRevoked,
// turystack:if company
  SessionScopeChanged,
// turystack:end
  sessionEventDataSchema,
  UserCreated,
  UserDeleted,
// turystack:if email_proof
  UserEmailChanged,
// turystack:end
// turystack:if email_verification || contact_claim && email_proof
  UserEmailVerified,
// turystack:end
// turystack:if sign_in_password
  UserPasswordChanged,
// turystack:end
// turystack:if phone_proof
  UserPhoneChanged,
// turystack:end
// turystack:if contact_claim && phone_proof
  UserPhoneVerified,
// turystack:end
// turystack:if !company
  UserRoleChanged,
  UserRoleDeleted,
// turystack:end
// turystack:if sign_in_social
  UserSocialIdentityCreated,
  UserSocialIdentityDeleted,
// turystack:end
  UserUpdated,
  userEventDataSchema,
// turystack:if !company
  userRoleEventDataSchema,
// turystack:end
// turystack:if sign_in_social
  userSocialIdentityEventDataSchema,
// turystack:end
// turystack:if workspaces
  WorkspaceCreated,
  WorkspaceDeleted,
  WorkspaceUpdated,
  workspaceEventDataSchema,
// turystack:end
} from '__SCOPE__/iam'

import {
// turystack:if company
  changeOf,
// turystack:end
  isPersonActor,
  personOf,
} from '@/entities/audit-event/audit-event-catalog/audit-event-catalog.js'

// Each subject is picked field by field: what the fact carries beside it never reaches the trail.
// turystack:if company
const organizationSubject = organizationEventDataSchema.pick({
  name: true,
  organization_id: true,
})

// turystack:end
// turystack:if workspaces
const workspaceSubject = workspaceEventDataSchema.pick({
  name: true,
  workspace_id: true,
})

// turystack:end
const invitationSubject = invitationEventDataSchema.pick({
// turystack:if invite_to_email
  email: true,
// turystack:end
  invitation_id: true,
// turystack:if invite_to_phone
  phone: true,
// turystack:end
  role_id: true,
})

// turystack:if company
const memberSubject = membershipEventDataSchema.pick({
  membership_id: true,
  role_id: true,
  user_id: true,
})
// turystack:else
const memberSubject = userRoleEventDataSchema.pick({
  role_id: true,
  user_id: true,
  user_role_id: true,
})
// turystack:end

const roleSubject = roleEventDataSchema.pick({
  key: true,
  name: true,
  role_id: true,
})

const accountSubject = userEventDataSchema.pick({
  user_id: true,
})

const sessionSubject = sessionEventDataSchema.pick({
  client: true,
  session_id: true,
  user_id: true,
})

export const iamAuditEventCatalog = [
// turystack:if company
  defineAuditAction({
    action: 'organization_created',
    from: OrganizationCreated,
    map: (fact) => ({
      occurred_at: fact.created_at,
      organization_id: fact.organization_id,
      subject: pick(fact, [
        'name',
        'organization_id',
      ]),
    }),
    subject: organizationSubject,
  }),
// turystack:end
// turystack:if company
  defineAuditAction({
    action: 'organization_updated',
    changes: organizationEventDataSchema.keyof().options,
    from: OrganizationUpdated,
    map: (fact) => ({
      changes: fact.changes,
      organization_id: fact.organization_id,
      subject: pick(fact, [
        'name',
        'organization_id',
      ]),
    }),
    subject: organizationSubject,
  }),
// turystack:end
// turystack:if company
  defineAuditAction({
    action: 'organization_suspended',
    changes: [
      'status',
    ],
    from: OrganizationSuspended,
    map: (fact) => ({
      changes: changeOf('status', 'active', 'suspended'),
      organization_id: fact.organization_id,
      subject: pick(fact, [
        'name',
        'organization_id',
      ]),
    }),
    subject: organizationSubject,
  }),
// turystack:end
// turystack:if company
  defineAuditAction({
    action: 'organization_reinstated',
    changes: [
      'status',
    ],
    from: OrganizationReinstated,
    map: (fact) => ({
      changes: changeOf('status', 'suspended', 'active'),
      organization_id: fact.organization_id,
      subject: pick(fact, [
        'name',
        'organization_id',
      ]),
    }),
    subject: organizationSubject,
  }),
// turystack:end
// turystack:if company
  defineAuditAction({
    action: 'organization_deleted',
    from: OrganizationDeleted,
    map: (fact) => ({
      organization_id: fact.organization_id,
      subject: pick(fact, [
        'name',
        'organization_id',
      ]),
    }),
    subject: organizationSubject,
  }),
// turystack:end
// turystack:if workspaces
  defineAuditAction({
    action: 'workspace_created',
    from: WorkspaceCreated,
    map: (fact) => ({
      organization_id: fact.organization_id,
      subject: pick(fact, [
        'name',
        'workspace_id',
      ]),
      workspace_id: fact.workspace_id,
    }),
    subject: workspaceSubject,
  }),
// turystack:end
// turystack:if workspaces
  defineAuditAction({
    action: 'workspace_updated',
    changes: workspaceEventDataSchema.keyof().options,
    from: WorkspaceUpdated,
    map: (fact) => ({
      changes: fact.changes,
      organization_id: fact.organization_id,
      subject: pick(fact, [
        'name',
        'workspace_id',
      ]),
      workspace_id: fact.workspace_id,
    }),
    subject: workspaceSubject,
  }),
// turystack:end
// turystack:if workspaces
  defineAuditAction({
    action: 'workspace_deleted',
    from: WorkspaceDeleted,
    map: (fact) => ({
      organization_id: fact.organization_id,
      subject: pick(fact, [
        'name',
        'workspace_id',
      ]),
      workspace_id: fact.workspace_id,
    }),
    subject: workspaceSubject,
  }),
// turystack:end
  defineAuditAction({
    action: 'member_invited',
    from: [
      InvitationCreated,
      InvitationRenewed,
    ],
    map: (fact) => ({
// turystack:if company
      organization_id: fact.organization_id,
// turystack:else
      organization_id: null,
// turystack:end
      subject: pick(fact, [
// turystack:if invite_to_email
        'email',
// turystack:end
        'invitation_id',
// turystack:if invite_to_phone
        'phone',
// turystack:end
        'role_id',
      ]),
// turystack:if workspaces
      workspace_id: fact.workspace_id,
// turystack:end
    }),
    subject: invitationSubject,
  }),
  defineAuditAction({
    action: 'invitation_revoked',
    from: InvitationRevoked,
    map: (fact) => ({
      occurred_at: fact.revoked_at ?? undefined,
// turystack:if company
      organization_id: fact.organization_id,
// turystack:else
      organization_id: null,
// turystack:end
      subject: pick(fact, [
// turystack:if invite_to_email
        'email',
// turystack:end
        'invitation_id',
// turystack:if invite_to_phone
        'phone',
// turystack:end
        'role_id',
      ]),
// turystack:if workspaces
      workspace_id: fact.workspace_id,
// turystack:end
    }),
    subject: invitationSubject,
  }),
// turystack:if invite_link
  defineAuditAction({
    action: 'invitation_verified',
    from: InvitationVerified,
    map: (fact) => ({
// turystack:if company
      organization_id: fact.organization_id,
// turystack:else
      organization_id: null,
// turystack:end
      subject: pick(fact, [
// turystack:if invite_to_email
        'email',
// turystack:end
        'invitation_id',
// turystack:if invite_to_phone
        'phone',
// turystack:end
        'role_id',
      ]),
// turystack:if workspaces
      workspace_id: fact.workspace_id,
// turystack:end
    }),
    subject: invitationSubject,
  }),
// turystack:end
  defineAuditAction({
    action: 'member_joined',
    actor: (fact, { actor }) => personOf(fact.user_id, actor),
    from: InvitationClaimed,
    map: (fact) => ({
      occurred_at: fact.accepted_at ?? undefined,
// turystack:if company
      organization_id: fact.organization_id,
// turystack:else
      organization_id: null,
// turystack:end
      subject: pick(fact, [
// turystack:if invite_to_email
        'email',
// turystack:end
        'invitation_id',
// turystack:if invite_to_phone
        'phone',
// turystack:end
        'role_id',
        'user_id',
      ]),
// turystack:if workspaces
      workspace_id: fact.workspace_id,
// turystack:end
    }),
    subject: invitationSubject.extend(
      invitationEventDataSchema.pick({
        user_id: true,
      }).shape,
    ),
  }),
// turystack:if company
  defineAuditAction({
    action: 'member_role_changed',
    changes: membershipEventDataSchema.keyof().options,
    from: MembershipRoleChanged,
    map: (fact) => ({
      changes: fact.changes,
      organization_id: fact.organization_id,
      subject: pick(fact, [
        'membership_id',
        'role_id',
        'user_id',
      ]),
// turystack:if workspaces
      workspace_id: fact.workspace_id,
// turystack:end
    }),
    subject: memberSubject,
  }),
  defineAuditAction({
    action: 'member_removed',
    from: MembershipDeleted,
    map: (fact) => ({
      organization_id: fact.organization_id,
      subject: pick(fact, [
        'membership_id',
        'role_id',
        'user_id',
      ]),
// turystack:if workspaces
      workspace_id: fact.workspace_id,
// turystack:end
    }),
    subject: memberSubject,
  }),
// turystack:else
  defineAuditAction({
    action: 'member_role_changed',
    changes: userRoleEventDataSchema.keyof().options,
    from: UserRoleChanged,
    map: (fact) => ({
      changes: fact.changes,
      organization_id: null,
      subject: pick(fact, [
        'role_id',
        'user_id',
        'user_role_id',
      ]),
    }),
    subject: memberSubject,
  }),
  defineAuditAction({
    action: 'member_removed',
    from: UserRoleDeleted,
    map: (fact) => ({
      organization_id: null,
      subject: pick(fact, [
        'role_id',
        'user_id',
        'user_role_id',
      ]),
    }),
    subject: memberSubject,
  }),
// turystack:end
  defineAuditAction({
    action: 'role_created',
    from: RoleCreated,
    map: (fact) => ({
// turystack:if company
      organization_id: fact.organization_id,
// turystack:else
      organization_id: null,
// turystack:end
      subject: pick(fact, [
        'key',
        'name',
        'role_id',
      ]),
    }),
    subject: roleSubject,
  }),
  defineAuditAction({
    action: 'role_updated',
    changes: [
      ...roleEventDataSchema.keyof().options,
      'permissions',
    ],
    from: RoleUpdated,
    map: (fact) => ({
      changes: fact.changes,
// turystack:if company
      organization_id: fact.organization_id,
// turystack:else
      organization_id: null,
// turystack:end
      subject: pick(fact, [
        'key',
        'name',
        'role_id',
      ]),
    }),
    subject: roleSubject,
  }),
  defineAuditAction({
    action: 'role_deleted',
    from: RoleDeleted,
    map: (fact) => ({
// turystack:if company
      organization_id: fact.organization_id,
// turystack:else
      organization_id: null,
// turystack:end
      subject: pick(fact, [
        'key',
        'name',
        'role_id',
      ]),
    }),
    subject: roleSubject,
  }),
  defineAuditAction({
    action: 'user_created',
    actor: (fact, { actor }) => personOf(fact.user_id, actor),
    from: UserCreated,
    map: (fact) => ({
      occurred_at: fact.created_at,
      organization_id: null,
      subject: pick(fact, [
        'name',
        'user_id',
      ]),
    }),
    subject: userEventDataSchema.pick({
      name: true,
      user_id: true,
    }),
  }),
  defineAuditAction({
    action: 'user_deleted',
    from: UserDeleted,
    map: (fact) => ({
      organization_id: null,
      subject: pick(fact, [
        'name',
        'user_id',
      ]),
    }),
    subject: userEventDataSchema.pick({
      name: true,
      user_id: true,
    }),
  }),
  defineAuditAction({
    action: 'user_updated',
    changes: userEventDataSchema.keyof().options,
    from: UserUpdated,
    map: (fact) => ({
      changes: fact.changes,
      organization_id: null,
      subject: pick(fact, [
        'user_id',
      ]),
    }),
    subject: accountSubject,
  }),
// turystack:if sign_in_password
  defineAuditAction({
    action: 'password_changed',
    actor: (fact, { actor }) => personOf(fact.user_id, actor),
    from: UserPasswordChanged,
    map: (fact) => ({
      occurred_at: fact.password_changed_at ?? undefined,
      organization_id: null,
      subject: pick(fact, [
        'user_id',
      ]),
    }),
    subject: accountSubject,
  }),
// turystack:end
// turystack:if email_proof
  defineAuditAction({
    action: 'email_changed',
    from: UserEmailChanged,
    map: (fact) => ({
      organization_id: null,
      subject: pick(fact, [
        'user_id',
      ]),
    }),
    subject: accountSubject,
  }),
// turystack:end
// turystack:if email_verification || contact_claim && email_proof
  defineAuditAction({
    action: 'email_verified',
    actor: (fact, { actor }) => personOf(fact.user_id, actor),
    from: UserEmailVerified,
    map: (fact) => ({
      organization_id: null,
      subject: pick(fact, [
        'user_id',
      ]),
    }),
    subject: accountSubject,
  }),
// turystack:end
// turystack:if phone_proof
  defineAuditAction({
    action: 'phone_changed',
    from: UserPhoneChanged,
    map: (fact) => ({
      organization_id: null,
      subject: pick(fact, [
        'user_id',
      ]),
    }),
    subject: accountSubject,
  }),
// turystack:end
// turystack:if contact_claim && phone_proof
  defineAuditAction({
    action: 'phone_verified',
    actor: (fact, { actor }) => personOf(fact.user_id, actor),
    from: UserPhoneVerified,
    map: (fact) => ({
      organization_id: null,
      subject: pick(fact, [
        'user_id',
      ]),
    }),
    subject: accountSubject,
  }),
// turystack:end
// turystack:if sign_in_social
  defineAuditAction({
    action: 'user_social_identity_linked',
    actor: (fact, { actor }) => personOf(fact.user_id, actor),
    from: UserSocialIdentityCreated,
    map: (fact) => ({
      occurred_at: fact.created_at,
      organization_id: null,
      subject: pick(fact, [
        'provider',
        'user_id',
      ]),
    }),
    subject: userSocialIdentityEventDataSchema.pick({
      provider: true,
      user_id: true,
    }),
  }),
  defineAuditAction({
    action: 'user_social_identity_unlinked',
    from: UserSocialIdentityDeleted,
    map: (fact) => ({
      organization_id: null,
      subject: pick(fact, [
        'provider',
        'user_id',
      ]),
    }),
    subject: userSocialIdentityEventDataSchema.pick({
      provider: true,
      user_id: true,
    }),
  }),
// turystack:end
  defineAuditAction({
    action: 'session_created',
    actor: (fact) => ({
      ...SYSTEM_ACTOR,
      actor_kind: fact.client === 'backoffice' ? 'operator' : 'user',
      actor_user_id: fact.user_id,
      client: fact.client,
      session_id: fact.session_id,
    }),
    from: SessionCreated,
    map: (fact) => ({
      occurred_at: fact.created_at,
      organization_id: null,
      subject: pick(fact, [
        'client',
        'method',
        'session_id',
        'user_id',
      ]),
    }),
    subject: sessionSubject.extend(
      sessionEventDataSchema.pick({
        method: true,
      }).shape,
    ),
  }),
// turystack:if company
  defineAuditAction({
    action: 'session_scope_changed',
    from: SessionScopeChanged,
    map: (fact) => ({
      organization_id: null,
      subject: pick(fact, [
        'client',
        'session_id',
        'user_id',
      ]),
    }),
    subject: sessionSubject,
  }),
// turystack:end
  defineAuditAction({
    action: 'session_revoked',
    from: SessionRevoked,
    map: (fact) => ({
      occurred_at: fact.revoked_at ?? undefined,
      organization_id: null,
      subject: pick(fact, [
        'client',
        'revoke_reason',
        'session_id',
        'user_id',
      ]),
    }),
    subject: sessionSubject.extend(
      sessionEventDataSchema.pick({
        revoke_reason: true,
      }).shape,
    ),
  }),
  defineAuditAction({
    action: 'verification_code_requested',
    from: OtpCreated,
    // Neither the code nor where it went is recorded, and a code nobody signed in asked for is not.
    map: (fact, { actor }) => {
      const isPerson = isPersonActor(actor)

      return isPerson
        ? {
            occurred_at: fact.created_at,
            organization_id: null,
            subject: pick(fact, [
              'channel',
              'purpose',
              'user_id',
            ]),
          }
        : null
    },
    subject: otpEventDataSchema.pick({
      channel: true,
      purpose: true,
      user_id: true,
    }),
  }),
]
