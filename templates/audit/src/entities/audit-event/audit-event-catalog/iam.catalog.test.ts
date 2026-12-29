import { describe, expect, it } from 'vitest'

import { SYSTEM_ACTOR } from '@turystack/nestjs-events'

import { OTP_CHANNELS, OTP_PURPOSES } from '__SCOPE__/database'
import {
  InvitationClaimed,
  InvitationCreated,
  InvitationRenewed,
  InvitationRevoked,
// turystack:if invite_link
  InvitationVerified,
// turystack:end
// turystack:if company
  MembershipDeleted,
  MembershipRoleChanged,
  OrganizationCreated,
  OrganizationDeleted,
  OrganizationReinstated,
  OrganizationSuspended,
  OrganizationUpdated,
// turystack:end
  OtpCreated,
  RoleCreated,
  RoleDeleted,
  RoleUpdated,
  SessionCreated,
  SessionRevoked,
// turystack:if company
  SessionScopeChanged,
// turystack:end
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
// turystack:if workspaces
  WorkspaceCreated,
  WorkspaceDeleted,
  WorkspaceUpdated,
// turystack:end
} from '__SCOPE__/iam'

import {
  auditRowsOf,
  mockAuditFact,
} from '@/entities/audit-event/audit-event.mock.js'
import { iamAuditEventCatalog } from '@/entities/audit-event/audit-event-catalog/index.js'

const FACT = mockAuditFact()
const PERSON = FACT.person
// turystack:if company
const PUBLISHED_AT = FACT.published_at
// turystack:end

const AT = new Date('2026-09-07T09:41:33.000Z')
const LATER = new Date('2026-09-14T09:41:33.000Z')

// turystack:if company
const ORGANIZATION_ID = 'org_00UTbS6uO030GzsnP45TGzmy'
// turystack:end
const ROLE_ID = 'rol_00UTbRnXx02ycDK28bqmNXUm'
const SESSION_ID = 'ses_00UTbTz3Q02vbMIZo4Vbukdc'
const USER_ID = 'usr_00UTbTGAj02vptbQdLyYx7M9'
// turystack:if workspaces
const WORKSPACE_ID = 'wks_00UTbS6uO030GzsnP45TGzmz'
// turystack:end

// turystack:if company
const OWNER = {
  organization_id: ORGANIZATION_ID,
}
// turystack:else
const OWNER = {
  organization_id: null,
}
// turystack:end

const ACCOUNT = {
  avatar_url: null,
  created_at: AT,
// turystack:if email
  email: 'ana@acme.test',
  email_verified_at: null,
// turystack:end
// turystack:if sign_in_password
  failed_sign_in_attempts: 0,
// turystack:end
  identifier: USER_ID,
  last_signed_in_at: null,
  locale: 'pt-br',
  name: 'Ana Ribeiro',
// turystack:if sign_in_password
  password_changed_at: AT,
// turystack:end
// turystack:if phone
  phone: '+5548999990000',
  phone_country: 'br',
  phone_verified_at: null,
// turystack:end
// turystack:if sign_in_password
  sign_in_unlocks_at: null,
// turystack:end
  time_zone: 'America/Sao_Paulo',
  user_id: USER_ID,
}

const INVITATION = {
  accepted_at: null,
  created_at: AT,
// turystack:if invite_to_email
  email: 'bia@acme.test',
// turystack:end
  expires_at: LATER,
  identifier: 'ivt_00UTlSh6202t8vJ0IY0zmZdo',
  invitation_id: 'ivt_00UTlSh6202t8vJ0IY0zmZdo',
// turystack:if company
  organization_id: ORGANIZATION_ID,
// turystack:end
// turystack:if invite_to_phone && invite_to_email
  phone: null,
// turystack:end
// turystack:if invite_to_phone && !invite_to_email
  phone: '+5511998877660',
// turystack:end
  revoked_at: null,
  role_id: ROLE_ID,
  status: 'pending',
  user_id: null,
// turystack:if workspaces
  workspace_id: WORKSPACE_ID,
// turystack:end
}

const ROLE = {
  description: null,
  identifier: ROLE_ID,
  key: 'support',
// turystack:if company
  kind: 'environment',
// turystack:else
  audience: 'platform',
// turystack:end
  name: 'Support',
// turystack:if company
  organization_id: ORGANIZATION_ID,
// turystack:end
  role_id: ROLE_ID,
}

const SESSION = {
  client: 'backoffice',
  created_at: AT,
  device: null,
  expires_at: LATER,
  identifier: SESSION_ID,
  last_used_at: AT,
  location: null,
  method: '__SESSION_METHOD__',
// turystack:if company
  organization_id: ORGANIZATION_ID,
// turystack:end
  revoke_reason: null,
  revoked_at: null,
  session_id: SESSION_ID,
  status: 'active',
  user_id: USER_ID,
// turystack:if workspaces
  workspace_id: null,
// turystack:end
}

const CODE = {
  attempts: 0,
  channel: OTP_CHANNELS[0],
  consumed_at: null,
  created_at: AT,
  expires_at: LATER,
  identifier: 'otp_00UTbTz3Q02vbMIZo4Vbukdd',
  otp_id: 'otp_00UTbTz3Q02vbMIZo4Vbukdd',
  purpose: OTP_PURPOSES[0],
  target: 'ana@acme.test',
  user_id: USER_ID,
}
// turystack:if company

const ORGANIZATION = {
  created_at: AT,
  identifier: ORGANIZATION_ID,
  kind: 'customer',
  name: 'Acme',
  organization_id: ORGANIZATION_ID,
  slug: 'acme',
  status: 'active',
// turystack:if workspaces
  workspace_mode: 'multi',
// turystack:end
}

const MEMBERSHIP = {
  created_at: AT,
  identifier: 'mbr_00UTbSdqC02wF1qAH06PRpRo',
  membership_id: 'mbr_00UTbSdqC02wF1qAH06PRpRo',
  organization_id: ORGANIZATION_ID,
  role_id: ROLE_ID,
  status: 'active',
  user_id: USER_ID,
// turystack:if workspaces
  workspace_id: null,
// turystack:end
}
// turystack:else

const USER_ROLE = {
  audience: 'platform',
  created_at: AT,
  identifier: 'uro_00UTbSdqC02wF1qAH06PRpRo',
  role_id: ROLE_ID,
  user_id: USER_ID,
  user_role_id: 'uro_00UTbSdqC02wF1qAH06PRpRo',
}
// turystack:end
// turystack:if workspaces

const WORKSPACE = {
  identifier: WORKSPACE_ID,
  is_default: false,
  name: 'Sales',
  organization_id: ORGANIZATION_ID,
  slug: 'sales',
  workspace_id: WORKSPACE_ID,
}
// turystack:end

const RENAMED = {
  name: {
    after: 'New name',
    before: 'Old name',
  },
}

const ACCOUNT_SUBJECT = {
  user_id: USER_ID,
}

const INVITATION_SUBJECT = {
// turystack:if invite_to_email
  email: 'bia@acme.test',
// turystack:end
  invitation_id: INVITATION.invitation_id,
// turystack:if invite_to_phone && invite_to_email
  phone: null,
// turystack:end
// turystack:if invite_to_phone && !invite_to_email
  phone: '+5511998877660',
// turystack:end
  role_id: ROLE_ID,
}

const ROLE_SUBJECT = {
  key: 'support',
  name: 'Support',
  role_id: ROLE_ID,
}

function recorded(...delivery: Parameters<typeof auditRowsOf> extends [
  unknown,
  ...infer Rest,
]
  ? Rest
  : never) {
  return auditRowsOf(iamAuditEventCatalog, ...delivery)
}

describe('the catalogue of iam', () => {
// turystack:if company
  it('records an organization from its creation to its removal', () => {
    const subject = {
      name: 'Acme',
      organization_id: ORGANIZATION_ID,
    }

    expect(recorded(OrganizationCreated, ORGANIZATION, PERSON)).toEqual([
      expect.objectContaining({
        ...PERSON,
        action: 'organization_created',
        changes: {},
        occurred_at: AT,
        organization_id: ORGANIZATION_ID,
        subject,
      }),
    ])
    expect(
      recorded(
        OrganizationUpdated,
        {
          ...ORGANIZATION,
          changes: RENAMED,
        },
        PERSON,
      ),
    ).toEqual([
      expect.objectContaining({
        action: 'organization_updated',
        changes: RENAMED,
        occurred_at: PUBLISHED_AT,
        subject,
      }),
    ])
    expect(recorded(OrganizationSuspended, ORGANIZATION, PERSON)).toEqual([
      expect.objectContaining({
        action: 'organization_suspended',
        changes: {
          status: {
            after: 'suspended',
            before: 'active',
          },
        },
        subject,
      }),
    ])
    expect(recorded(OrganizationReinstated, ORGANIZATION, PERSON)).toEqual([
      expect.objectContaining({
        action: 'organization_reinstated',
        changes: {
          status: {
            after: 'active',
            before: 'suspended',
          },
        },
        subject,
      }),
    ])
    expect(recorded(OrganizationDeleted, ORGANIZATION, PERSON)).toEqual([
      expect.objectContaining({
        action: 'organization_deleted',
        subject,
      }),
    ])
  })

// turystack:end
// turystack:if workspaces
  it('records a workspace in its organization and in itself', () => {
    const row = {
      organization_id: ORGANIZATION_ID,
      subject: {
        name: 'Sales',
        workspace_id: WORKSPACE_ID,
      },
      workspace_id: WORKSPACE_ID,
    }

    expect(recorded(WorkspaceCreated, WORKSPACE, PERSON)).toEqual([
      expect.objectContaining({
        ...row,
        action: 'workspace_created',
      }),
    ])
    expect(
      recorded(
        WorkspaceUpdated,
        {
          ...WORKSPACE,
          changes: RENAMED,
        },
        PERSON,
      ),
    ).toEqual([
      expect.objectContaining({
        ...row,
        action: 'workspace_updated',
        changes: RENAMED,
      }),
    ])
    expect(recorded(WorkspaceDeleted, WORKSPACE, PERSON)).toEqual([
      expect.objectContaining({
        ...row,
        action: 'workspace_deleted',
      }),
    ])
  })

// turystack:end
  it('records an invitation sent, sent again and revoked', () => {
    for (const contract of [
      InvitationCreated,
      InvitationRenewed,
    ]) {
      expect(recorded(contract, INVITATION, PERSON)).toEqual([
        expect.objectContaining({
          ...OWNER,
          action: 'member_invited',
          subject: INVITATION_SUBJECT,
        }),
      ])
    }

    expect(
      recorded(
        InvitationRevoked,
        {
          ...INVITATION,
          revoked_at: LATER,
          status: 'revoked',
        },
        PERSON,
      ),
    ).toEqual([
      expect.objectContaining({
        ...OWNER,
        action: 'invitation_revoked',
        occurred_at: LATER,
        subject: INVITATION_SUBJECT,
      }),
    ])
  })

// turystack:if invite_link
  it('records the contact of an invitation proved, though no session carried it', () => {
    expect(recorded(InvitationVerified, INVITATION, SYSTEM_ACTOR)).toEqual([
      expect.objectContaining({
        action: 'invitation_verified',
        subject: INVITATION_SUBJECT,
      }),
    ])
  })

// turystack:end
  it('records who accepted an invitation, though no session carried them yet', () => {
    expect(
      recorded(
        InvitationClaimed,
        {
          ...INVITATION,
          accepted_at: LATER,
          status: 'accepted',
          user_id: USER_ID,
        },
        SYSTEM_ACTOR,
      ),
    ).toEqual([
      expect.objectContaining({
        ...OWNER,
        action: 'member_joined',
        actor_kind: 'user',
        actor_user_id: USER_ID,
        occurred_at: LATER,
        subject: {
          ...INVITATION_SUBJECT,
          user_id: USER_ID,
        },
      }),
    ])
  })

  it('records a member whose role changed, and one removed', () => {
    const changes = {
      role_id: {
        after: ROLE_ID,
        before: 'rol_00UTbRnXx02ycDK28bqmNXUn',
      },
    }
// turystack:if company
    const subject = {
      membership_id: MEMBERSHIP.membership_id,
      role_id: ROLE_ID,
      user_id: USER_ID,
    }
    const [changed] = recorded(
      MembershipRoleChanged,
      {
        ...MEMBERSHIP,
        changes,
      },
      PERSON,
    )
    const [removed] = recorded(MembershipDeleted, MEMBERSHIP, PERSON)
// turystack:else
    const subject = {
      role_id: ROLE_ID,
      user_id: USER_ID,
      user_role_id: USER_ROLE.user_role_id,
    }
    const [changed] = recorded(
      UserRoleChanged,
      {
        ...USER_ROLE,
        changes,
      },
      PERSON,
    )
    const [removed] = recorded(UserRoleDeleted, USER_ROLE, PERSON)
// turystack:end

    expect(changed).toMatchObject({
      ...OWNER,
      action: 'member_role_changed',
      changes,
      subject,
    })
    expect(removed).toMatchObject({
      ...OWNER,
      action: 'member_removed',
      changes: {},
      subject,
    })
  })

  it('records a role written, with the permissions it gained and lost', () => {
    const changes = {
      permissions: {
        after: [
          'backoffice:role.read',
        ],
        before: [],
      },
    }

    expect(recorded(RoleCreated, ROLE, PERSON)).toEqual([
      expect.objectContaining({
        ...OWNER,
        action: 'role_created',
        subject: ROLE_SUBJECT,
      }),
    ])
    expect(
      recorded(
        RoleUpdated,
        {
          ...ROLE,
          changes,
        },
        PERSON,
      ),
    ).toEqual([
      expect.objectContaining({
        ...OWNER,
        action: 'role_updated',
        changes,
        subject: ROLE_SUBJECT,
      }),
    ])
    expect(recorded(RoleDeleted, ROLE, PERSON)).toEqual([
      expect.objectContaining({
        ...OWNER,
        action: 'role_deleted',
        subject: ROLE_SUBJECT,
      }),
    ])
  })

  it('records an account created by the person themself, and what they changed in it', () => {
    expect(recorded(UserCreated, ACCOUNT, SYSTEM_ACTOR)).toEqual([
      expect.objectContaining({
        action: 'user_created',
        actor_kind: 'user',
        actor_user_id: USER_ID,
        occurred_at: AT,
        organization_id: null,
        subject: {
          name: 'Ana Ribeiro',
          user_id: USER_ID,
        },
      }),
    ])
    expect(
      recorded(
        UserUpdated,
        {
          ...ACCOUNT,
          changes: RENAMED,
        },
        PERSON,
      ),
    ).toEqual([
      expect.objectContaining({
        action: 'user_updated',
        changes: RENAMED,
        organization_id: null,
        subject: ACCOUNT_SUBJECT,
      }),
    ])
  })

  it('records an account deleted by its own person', () => {
    expect(recorded(UserDeleted, ACCOUNT, PERSON)).toEqual([
      expect.objectContaining({
        action: 'user_deleted',
        actor_user_id: PERSON.actor_user_id,
        organization_id: null,
        subject: {
          name: 'Ana Ribeiro',
          user_id: USER_ID,
        },
      }),
    ])
  })

// turystack:if sign_in_password
  it('records that a password changed, and nothing else', () => {
    expect(recorded(UserPasswordChanged, ACCOUNT, PERSON)).toEqual([
      expect.objectContaining({
        action: 'password_changed',
        changes: {},
        occurred_at: AT,
        subject: ACCOUNT_SUBJECT,
      }),
    ])
  })

// turystack:end
// turystack:if email_proof
  it('records that the e-mail changed, and not to which', () => {
    expect(recorded(UserEmailChanged, ACCOUNT, PERSON)).toEqual([
      expect.objectContaining({
        action: 'email_changed',
        changes: {},
        subject: ACCOUNT_SUBJECT,
      }),
    ])
  })

// turystack:end
// turystack:if email_verification || contact_claim && email_proof
  it('records the e-mail proved', () => {
    expect(recorded(UserEmailVerified, ACCOUNT, SYSTEM_ACTOR)).toEqual([
      expect.objectContaining({
        action: 'email_verified',
        actor_user_id: USER_ID,
        subject: ACCOUNT_SUBJECT,
      }),
    ])
  })

// turystack:end
// turystack:if phone_proof
  it('records that the phone changed, and not to which', () => {
    expect(recorded(UserPhoneChanged, ACCOUNT, PERSON)).toEqual([
      expect.objectContaining({
        action: 'phone_changed',
        changes: {},
        subject: ACCOUNT_SUBJECT,
      }),
    ])
  })

// turystack:end
// turystack:if contact_claim && phone_proof
  it('records the phone proved', () => {
    expect(recorded(UserPhoneVerified, ACCOUNT, SYSTEM_ACTOR)).toEqual([
      expect.objectContaining({
        action: 'phone_verified',
        actor_user_id: USER_ID,
        subject: ACCOUNT_SUBJECT,
      }),
    ])
  })

// turystack:end
// turystack:if sign_in_social
  it('records a provider linked, without the account there', () => {
    expect(
      recorded(
        UserSocialIdentityCreated,
        {
          created_at: AT,
          identifier: 'usi_00UTbTz3Q02vbMIZo4Vbukde',
          last_used_at: null,
          provider: '__SOCIAL_PROVIDER__',
          provider_email: 'ana@acme.test',
          provider_user_id: '1093',
          user_id: USER_ID,
          user_social_identity_id: 'usi_00UTbTz3Q02vbMIZo4Vbukde',
        },
        SYSTEM_ACTOR,
      ),
    ).toEqual([
      expect.objectContaining({
        action: 'user_social_identity_linked',
        actor_user_id: USER_ID,
        subject: {
          provider: '__SOCIAL_PROVIDER__',
          user_id: USER_ID,
        },
      }),
    ])
  })

  it('records a provider unlinked by the person, without the account there', () => {
    expect(
      recorded(
        UserSocialIdentityDeleted,
        {
          created_at: AT,
          identifier: 'usi_00UTbTz3Q02vbMIZo4Vbukde',
          last_used_at: null,
          provider: '__SOCIAL_PROVIDER__',
          provider_email: 'ana@acme.test',
          provider_user_id: '1093',
          user_id: USER_ID,
          user_social_identity_id: 'usi_00UTbTz3Q02vbMIZo4Vbukde',
        },
        PERSON,
      ),
    ).toEqual([
      expect.objectContaining({
        action: 'user_social_identity_unlinked',
        actor_user_id: PERSON.actor_user_id,
        subject: {
          provider: '__SOCIAL_PROVIDER__',
          user_id: USER_ID,
        },
      }),
    ])
  })

// turystack:end
  it('records a sign-in by the session it opened, an operator in the backoffice', () => {
    const [operator] = recorded(SessionCreated, SESSION, SYSTEM_ACTOR)
    const [person] = recorded(
      SessionCreated,
      {
        ...SESSION,
        client: '__PRODUCT_CLIENT__',
      },
      SYSTEM_ACTOR,
    )

    expect(operator).toMatchObject({
      action: 'session_created',
      actor_kind: 'operator',
      actor_user_id: USER_ID,
      client: 'backoffice',
      occurred_at: AT,
      session_id: SESSION_ID,
      subject: {
        client: 'backoffice',
        method: '__SESSION_METHOD__',
        session_id: SESSION_ID,
        user_id: USER_ID,
      },
    })
    expect(person).toMatchObject({
      actor_kind: 'user',
      client: '__PRODUCT_CLIENT__',
    })
  })

  it('records a session that ended, and why', () => {
    expect(
      recorded(
        SessionRevoked,
        {
          ...SESSION,
          revoke_reason: 'sign_out',
          revoked_at: LATER,
          status: 'revoked',
        },
        PERSON,
      ),
    ).toEqual([
      expect.objectContaining({
        action: 'session_revoked',
        occurred_at: LATER,
        subject: {
          client: 'backoffice',
          revoke_reason: 'sign_out',
          session_id: SESSION_ID,
          user_id: USER_ID,
        },
      }),
    ])
  })

// turystack:if company
  it('records a session that switched organization', () => {
    expect(recorded(SessionScopeChanged, SESSION, PERSON)).toEqual([
      expect.objectContaining({
        action: 'session_scope_changed',
        organization_id: null,
        subject: {
          client: 'backoffice',
          session_id: SESSION_ID,
          user_id: USER_ID,
        },
      }),
    ])
  })

// turystack:end
  it('records a code a signed-in person asked for, never where it went', () => {
    expect(recorded(OtpCreated, CODE, PERSON)).toEqual([
      expect.objectContaining({
        action: 'verification_code_requested',
        subject: {
          channel: CODE.channel,
          purpose: CODE.purpose,
          user_id: USER_ID,
        },
      }),
    ])
    expect(recorded(OtpCreated, CODE, SYSTEM_ACTOR)).toEqual([])
  })
})
