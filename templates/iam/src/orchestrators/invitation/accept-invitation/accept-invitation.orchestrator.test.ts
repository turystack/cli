// turystack:file-if workspaces
import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { describe, expect, it, vi } from 'vitest'
import { iamExceptions } from '@/support/iam.exceptions.js'
import { Invitation, mockInvitation } from '@/entities/invitation/index.js'
import { mockMembership } from '@/entities/membership/index.js'
import {
// turystack:if phone_required || !invite_to_email
  mockPhoneOf,
// turystack:end
  mockUser,
// turystack:if account_form && invitation_identifier || invitation_code
  mockUserContact,
// turystack:end
  mockUserContacts,
  type User,
} from '@/entities/user/index.js'
// turystack:if sign_in_social
import type { UserSocialIdentityProfile } from '@/entities/user-social-identity/index.js'
// turystack:end
import { AcceptInvitationOrchestrator } from '@/orchestrators/invitation/accept-invitation/index.js'
import { ClaimInvitationUseCase } from '@/use-cases/invitation/claim-invitation/index.js'
import { GetAcceptableInvitationUseCase } from '@/use-cases/invitation/get-acceptable-invitation/index.js'
import { CreateMembershipUseCase } from '@/use-cases/membership/create-membership/index.js'
import { VerifyOrganizationAdmissionUseCase } from '@/use-cases/organization/verify-organization-admission/index.js'
// turystack:if invitation_code || invite_to_email && sign_up_phone_code || account_form && invitation_email_code
import { ConsumeOtpUseCase } from '@/use-cases/otp/consume-otp/index.js'
// turystack:end
// turystack:if email_verification && !sign_up_phone_code && invitation_code || email_verification && !sign_up_phone_code && sign_in_social
import { RevokeSessionsUseCase } from '@/use-cases/session/revoke-sessions/index.js'
// turystack:end
import { FindUserUseCase } from '@/use-cases/user/find-user/index.js'
import { GetUserUseCase } from '@/use-cases/user/get-user/index.js'
// turystack:if invitation_code || sign_in_social
import { ChangeUserLastSignInUseCase } from '@/use-cases/user/change-user-last-sign-in/index.js'
// turystack:end
// turystack:if sign_in_social && email_proof
import { CreateUserSocialIdentityUseCase } from '@/use-cases/user-social-identity/create-user-social-identity/index.js'
// turystack:end
import { CreateUserUseCase } from '@/use-cases/user/create-user/index.js'
// turystack:if sign_in_social
import { FindSocialUserUseCase } from '@/use-cases/user/find-social-user/index.js'
// turystack:end
// turystack:if email_verification && !sign_up_phone_code && invitation_code || email_verification && !sign_up_phone_code && sign_in_social
import { VerifyUserEmailUseCase } from '@/use-cases/user/verify-user-email/index.js'
// turystack:end
// turystack:if sign_in_password
import { VerifyUserPasswordUseCase } from '@/use-cases/user/verify-user-password/index.js'
// turystack:end
import { Injectable } from '@nestjs/common'
import { Transactional } from '@turystack/nestjs-database'
import { sql } from 'drizzle-orm'
import { ConfigService } from '@turystack/nestjs-config'
import { ContextModule } from '@turystack/nestjs-context'
import { NotificationService } from '@turystack/nestjs-notifications'
import { OAuthService } from '@turystack/nestjs-oauth'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import type { Actor } from '@/support/iam.authority.js'
import { SeedIam } from '@/support/iam.seed.js'
import { iamTables } from '@/database.tables.js'
// turystack:if invitation_code || invite_to_email && sign_up_phone_code || account_form && !invite_to_email && invitation_email_code
import { codeTopic } from '@/notifications/code.topic.js'
// turystack:end
// turystack:if invite_email || invite_whatsapp
import { invitationTopic } from '@/notifications/invitation.topic.js'
// turystack:end
import type { Organization } from '@/entities/organization/index.js'
import { PERMISSIONS } from '@/entities/permission/index.js'
import { Role } from '@/entities/role/index.js'
// turystack:if invite_workspace_choice
import type { Workspace } from '@/entities/workspace/index.js'
// turystack:end
import { InviteMemberOrchestrator } from '@/orchestrators/invitation/invite-member/index.js'
// turystack:if !invite_email && !invite_whatsapp
import { VerifyInvitationUseCase } from '@/use-cases/invitation/verify-invitation/index.js'
// turystack:end
import { CreateInvitationUseCase } from '@/use-cases/invitation/create-invitation/index.js'
import { FindMembershipUseCase } from '@/use-cases/membership/find-membership/index.js'
import { GetOrganizationUseCase } from '@/use-cases/organization/get-organization/index.js'
// turystack:if invitation_code || invite_to_email && sign_up_phone_code || account_form && !invite_to_email && invitation_email_code
import { CreateOtpUseCase } from '@/use-cases/otp/create-otp/index.js'
// turystack:end
import { GetAssignableRoleUseCase } from '@/use-cases/role/get-assignable-role/index.js'
import { GetShippedRoleUseCase } from '@/use-cases/role/get-shipped-role/index.js'
// turystack:if invite_workspace_choice
import { GetWorkspaceUseCase } from '@/use-cases/workspace/get-workspace/index.js'
// turystack:end
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'

const SYSTEM = {
  reader: systemReader(),
}


// Loaded through the use-cases this composes, which the spec stands in for.
vi.mock('__SCOPE__/oauth-clients', () => ({
  getClient: (id: string) =>
    (
      ({
        backoffice: {
          organizationKind: 'platform',
        },
        console: {
          organizationKind: 'customer',
        },
      }) as Record<
        string,
        {
          organizationKind: 'customer' | 'platform'
        }
      >
    )[id],
}))

const WORKSPACE_ID: PrefixedId<'wks'> = 'wks_00UTbSSHa02u9JdR1lZSjsKO'

const invitation = mockInvitation({
  workspace_id: WORKSPACE_ID,
})

const bia = mockUser({
// turystack:if email
  email: 'bia@acme.test',
  email_verified_at: new Date('2026-09-02T10:00:00.000Z'),
// turystack:end
  user_id: 'usr_00UTbTGAj02vptbQdLyYx7M9',
})

// turystack:if sign_in_social
const profile: UserSocialIdentityProfile = {
  email: 'bia@acme.test',
  email_verified: true,
  id: '104729183746501928374',
  name: 'Bia Souza',
  provider: '__SOCIAL_PROVIDER__',
}

// turystack:end
// What someone with an account proves it with.
const PROOF = {
// turystack:if sign_in_password
  password: 'Sup3rSecret!23',
// turystack:end
// turystack:if !sign_in_password && invitation_code
  code: '123456',
// turystack:end
// turystack:if !account_form
  social_identity: profile,
// turystack:end
}

// What opens the account of someone who has none.
const NEWCOMER = {
// turystack:if account_form
  name: 'Bia Souza',
// turystack:end
// turystack:if sign_in_password
  password: 'Sup3rSecret!23',
// turystack:end
// turystack:if !account_form
  social_identity: profile,
// turystack:end
}

function acceptInvitation(existing: User | undefined) {
  const findAcceptableInvitation = {
    execute: vi.fn().mockResolvedValue(invitation),
  }
  const admitToOrganization = {
    execute: vi.fn().mockResolvedValue(undefined),
  }
// turystack:if account_form
  const findUser = {
    execute: vi.fn().mockResolvedValue(existing),
  }
// turystack:end
// turystack:if sign_in_social
  const findSocialUser = {
    execute: vi.fn().mockResolvedValue(
      existing && {
        linkNeeded: false,
        user: existing,
      },
    ),
  }
// turystack:end
// turystack:if sign_in_social && email_proof
  const createSocialIdentity = {
    execute: vi.fn().mockResolvedValue(undefined),
  }
// turystack:end
// turystack:if invitation_code || invite_to_email && sign_up_phone_code || account_form && invitation_email_code
  const consumeCode = {
    execute: vi.fn().mockResolvedValue({
      user_id: bia.user_id,
    }),
  }
// turystack:end
// turystack:if email_verification && !sign_up_phone_code && invitation_code || email_verification && !sign_up_phone_code && sign_in_social
  const verifyEmail = {
    execute: vi.fn().mockResolvedValue(bia),
  }
  const revokeSessions = {
    execute: vi.fn().mockResolvedValue({
      revoked: 1,
    }),
  }
// turystack:end
// turystack:if invitation_code || sign_in_social
  const recordSignIn = {
    execute: vi.fn().mockResolvedValue(bia),
  }
// turystack:end
// turystack:if sign_in_password
  const signInWithPassword = {
    execute: vi.fn().mockResolvedValue(bia),
  }
// turystack:end
  const registerUser = {
    execute: vi.fn().mockResolvedValue(bia),
  }
  const createMembership = {
    execute: vi.fn().mockResolvedValue(mockMembership()),
  }
  const claimInvitation = {
    execute: vi.fn().mockResolvedValue(invitation),
  }

  return {
    acceptInvitation: new AcceptInvitationOrchestrator(
      findAcceptableInvitation as unknown as GetAcceptableInvitationUseCase,
      admitToOrganization as unknown as VerifyOrganizationAdmissionUseCase,
// turystack:if account_form
      findUser as unknown as FindUserUseCase,
// turystack:end
// turystack:if sign_in_social
      findSocialUser as unknown as FindSocialUserUseCase,
// turystack:end
// turystack:if sign_in_social && email_proof
      createSocialIdentity as unknown as CreateUserSocialIdentityUseCase,
// turystack:end
// turystack:if invitation_code || invite_to_email && sign_up_phone_code || account_form && invitation_email_code
      consumeCode as unknown as ConsumeOtpUseCase,
// turystack:end
// turystack:if email_verification && !sign_up_phone_code && invitation_code || email_verification && !sign_up_phone_code && sign_in_social
      verifyEmail as unknown as VerifyUserEmailUseCase,
      revokeSessions as unknown as RevokeSessionsUseCase,
// turystack:end
// turystack:if invitation_code || sign_in_social
      recordSignIn as unknown as ChangeUserLastSignInUseCase,
// turystack:end
// turystack:if sign_in_password
      signInWithPassword as unknown as VerifyUserPasswordUseCase,
// turystack:end
      registerUser as unknown as CreateUserUseCase,
      createMembership as unknown as CreateMembershipUseCase,
      claimInvitation as unknown as ClaimInvitationUseCase,
    ),
    admitToOrganization,
    claimInvitation,
// turystack:if invitation_code || invite_to_email && sign_up_phone_code || account_form && invitation_email_code
    consumeCode,
// turystack:end
    createMembership,
// turystack:if sign_in_social && email_proof
    createSocialIdentity,
// turystack:end
    findAcceptableInvitation,
// turystack:if sign_in_social
    findSocialUser,
// turystack:end
// turystack:if account_form
    findUser,
// turystack:end
// turystack:if invitation_code || sign_in_social
    recordSignIn,
// turystack:end
    registerUser,
// turystack:if email_verification && !sign_up_phone_code && invitation_code || email_verification && !sign_up_phone_code && sign_in_social
    revokeSessions,
// turystack:end
// turystack:if sign_in_password
    signInWithPassword,
// turystack:end
// turystack:if email_verification && !sign_up_phone_code && invitation_code || email_verification && !sign_up_phone_code && sign_in_social
    verifyEmail,
// turystack:end
  }
}

describe('AcceptInvitationOrchestrator', () => {
// turystack:if account_form
  it('signs up a new person at the invited address and makes them a member', async () => {
    const accept = acceptInvitation(undefined)

    await expect(
      accept.acceptInvitation.execute({
        locale: 'pt-br',
        name: 'Bia Souza',
// turystack:if sign_in_password
        password: 'Sup3rSecret!23',
// turystack:end
// turystack:if invite_to_email && phone_required
        phone: '+5511998877665',
// turystack:end
// turystack:if invite_to_email && sign_up_phone_code
        phone_code: '482913',
// turystack:end
// turystack:if !invite_to_email && invitation_email
        email: 'bia@acme.test',
// turystack:end
// turystack:if !invite_to_email && invitation_email_code
        email_code: '482913',
// turystack:end
        time_zone: 'America/Sao_Paulo',
        token: '__PROVED_TOKEN__',
        transaction_id: 'transaction-1',
      }),
    ).resolves.toEqual({
// turystack:if sign_in_password
      method: 'password',
// turystack:else
      method: 'code',
// turystack:end
      organization_id: invitation.organization_id,
// turystack:if sign_in_password
      password_changed_at: bia.password_changed_at,
// turystack:end
      user_id: bia.user_id,
      workspace_id: WORKSPACE_ID,
    })
    expect(accept.findAcceptableInvitation.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        token: '__PROVED_TOKEN__',
      }),
      {
        ...SYSTEM,
        lock: 'update',
      },
    )
    expect(accept.admitToOrganization.execute).toHaveBeenCalledWith({
      organization_id: invitation.organization_id,
      transaction_id: 'transaction-1',
    }, SYSTEM)
// turystack:if invitation_identifier
    expect(accept.findUser.execute).toHaveBeenCalledWith({
      identifier: '__INVITED_VALUE__',
// turystack:else
    expect(accept.findUser.execute).toHaveBeenCalledWith({
      email: 'bia@acme.test',
// turystack:end
    }, SYSTEM)
    expect(accept.registerUser.execute).toHaveBeenCalledWith({
// turystack:if invite_to_email || invitation_email
      email: 'bia@acme.test',
// turystack:end
// turystack:if invite_to_email && email_required || invitation_email_code
      email_verified: true,
// turystack:end
      locale: 'pt-br',
      name: 'Bia Souza',
// turystack:if sign_in_password
      password: 'Sup3rSecret!23',
// turystack:end
// turystack:if invite_to_email && phone_required
      phone: '+5511998877665',
// turystack:end
// turystack:if !invite_to_email
      phone: '__INVITED_VALUE__',
// turystack:end
      time_zone: 'America/Sao_Paulo',
    }, SYSTEM)
    expect(accept.createMembership.execute).toHaveBeenCalledWith({
      organization_id: invitation.organization_id,
      role_id: invitation.role_id,
      user_id: bia.user_id,
      workspace_id: WORKSPACE_ID,
    }, SYSTEM)
    expect(accept.claimInvitation.execute).toHaveBeenCalledWith({
      invitation_id: invitation.invitation_id,
      user_id: bia.user_id,
    }, SYSTEM)
// turystack:if sign_in_password
    expect(accept.signInWithPassword.execute).not.toHaveBeenCalled()
// turystack:end
// turystack:if invite_to_email && sign_up_phone_code
    expect(accept.consumeCode.execute).toHaveBeenCalledExactlyOnceWith({
      code: '482913',
      purpose: 'sign_up',
      target: '+5511998877665',
    }, SYSTEM)
// turystack:end
// turystack:if !invite_to_email && invitation_email_code
    expect(accept.consumeCode.execute).toHaveBeenCalledExactlyOnceWith({
      code: '482913',
      purpose: 'sign_up',
      target: 'bia@acme.test',
    }, SYSTEM)
// turystack:end
// turystack:if invite_to_email && invitation_code && !sign_up_phone_code || !invite_to_email && invitation_code && !invitation_email_code
    expect(accept.consumeCode.execute).not.toHaveBeenCalled()
// turystack:end
  })

// turystack:end
  it('joins nothing through a client that does not serve the organization, the backoffice’s', async () => {
    const accept = acceptInvitation(undefined)

    accept.admitToOrganization.execute.mockRejectedValue(
      new iamExceptions.organizationOutsideClient(),
    )

    await expect(
      accept.acceptInvitation.execute({
        ...NEWCOMER,
        locale: 'pt-br',
        token: '__PROVED_TOKEN__',
        transaction_id: 'transaction-1',
      }),
    ).rejects.toThrow(iamExceptions.organizationOutsideClient)
    expect(accept.registerUser.execute).not.toHaveBeenCalled()
    expect(accept.createMembership.execute).not.toHaveBeenCalled()
    expect(accept.claimInvitation.execute).not.toHaveBeenCalled()
  })

// turystack:if invitation_code
  it('lets someone with an account prove it by the code sent to the address', async () => {
    const accept = acceptInvitation(bia)

    await expect(
      accept.acceptInvitation.execute({
        code: '123456',
        locale: 'en',
        token: '__PROVED_TOKEN__',
        transaction_id: 'transaction-1',
      }),
    ).resolves.toMatchObject({
      method: 'code',
      user_id: bia.user_id,
    })
    expect(accept.consumeCode.execute).toHaveBeenCalledWith({
      code: '123456',
      purpose: 'sign_in',
      target: '__INVITED_VALUE__',
      user_id: bia.user_id,
    }, SYSTEM)
    expect(accept.recordSignIn.execute).toHaveBeenCalledWith({
      user_id: bia.user_id,
    }, SYSTEM)
    expect(accept.registerUser.execute).not.toHaveBeenCalled()
// turystack:if sign_in_password
    expect(accept.signInWithPassword.execute).not.toHaveBeenCalled()
// turystack:end
    expect(accept.claimInvitation.execute).toHaveBeenCalledOnce()
// turystack:if email_verification && !sign_up_phone_code
    expect(accept.verifyEmail.execute).not.toHaveBeenCalled()
    expect(accept.revokeSessions.execute).not.toHaveBeenCalled()
// turystack:end
  })

// turystack:end
// turystack:if email_verification && !sign_up_phone_code && invitation_code
  it('takes an account nobody had proved from whoever opened it, on the code', async () => {
    const unproved = mockUser({
      email: 'bia@acme.test',
      email_verified_at: null,
      user_id: bia.user_id,
    })
    const accept = acceptInvitation(unproved)

    await accept.acceptInvitation.execute({
      code: '123456',
// turystack:if !invite_to_email
      identifier: 'bia@acme.test',
// turystack:end
      locale: 'en',
      token: '__PROVED_TOKEN__',
      transaction_id: 'transaction-1',
    })

    expect(accept.verifyEmail.execute).toHaveBeenCalledWith({
      drop_password: true,
      user_id: bia.user_id,
    }, SYSTEM)
    expect(accept.revokeSessions.execute).toHaveBeenCalledWith({
      reason: 'password_changed',
      user_id: bia.user_id,
    }, SYSTEM)
  })

// turystack:end
// turystack:if sign_up_phone_code
// turystack:if invitation_code
  it('proves the account of another contact by the one the person says', async () => {
    const accept = acceptInvitation(bia)

    await accept.acceptInvitation.execute({
      code: '123456',
      identifier: '+5511998877665',
      locale: 'en',
      token: '__PROVED_TOKEN__',
      transaction_id: 'transaction-1',
    })

    expect(accept.findUser.execute).toHaveBeenCalledWith({
      identifier: '+5511998877665',
    }, SYSTEM)
    expect(accept.consumeCode.execute).toHaveBeenCalledWith({
      code: '123456',
      purpose: 'sign_in',
      target: '+5511998877665',
      user_id: bia.user_id,
    }, SYSTEM)
  })

// turystack:end
// turystack:end
// turystack:if sign_in_password
  it('lets someone with an account prove it by their password', async () => {
    const accept = acceptInvitation(bia)

    await expect(
      accept.acceptInvitation.execute({
        locale: 'en',
        password: 'Sup3rSecret!23',
        token: '__PROVED_TOKEN__',
        transaction_id: 'transaction-1',
      }),
    ).resolves.toMatchObject({
      method: 'password',
      user_id: bia.user_id,
    })
    expect(accept.signInWithPassword.execute).toHaveBeenCalledWith({
// turystack:if phone_proof
      identifier: '__INVITED_VALUE__',
// turystack:else
      email: 'bia@acme.test',
// turystack:end
      password: 'Sup3rSecret!23',
    }, SYSTEM)
// turystack:if invitation_code || invite_to_email && sign_up_phone_code || account_form && invitation_email_code
    expect(accept.consumeCode.execute).not.toHaveBeenCalled()
// turystack:end
    expect(accept.registerUser.execute).not.toHaveBeenCalled()
  })

// turystack:end
// turystack:if sign_in_password
  it.each([
    {
      password: 'Sup3rSecret!23',
    },
    {
      name: 'Bia Souza',
    },
  ])('refuses an address with no account as a wrong password is, unless both the name and the password come (%o)', async (details) => {
    const accept = acceptInvitation(undefined)

    accept.signInWithPassword.execute.mockRejectedValue(
      new iamExceptions.invalidCredentials(),
    )

    await expect(
      accept.acceptInvitation.execute({
        ...details,
        locale: 'en',
        token: '__PROVED_TOKEN__',
        transaction_id: 'transaction-1',
      }),
    ).rejects.toThrow(iamExceptions.invalidCredentials)
    expect(accept.signInWithPassword.execute).toHaveBeenCalledWith({
// turystack:if phone_proof
      identifier: '__INVITED_VALUE__',
// turystack:else
      email: 'bia@acme.test',
// turystack:end
      password: details.password,
    }, SYSTEM)
    expect(accept.registerUser.execute).not.toHaveBeenCalled()
  })

// turystack:end
// turystack:if invitation_code
  it('refuses a code for an address with no account as a wrong code is', async () => {
    const accept = acceptInvitation(undefined)

    accept.consumeCode.execute.mockRejectedValue(new iamExceptions.invalidCode())

    await expect(
      accept.acceptInvitation.execute({
        code: '123456',
        locale: 'en',
        token: '__PROVED_TOKEN__',
        transaction_id: 'transaction-1',
      }),
    ).rejects.toThrow(iamExceptions.invalidCode)
    expect(accept.consumeCode.execute).toHaveBeenCalledWith({
      code: '123456',
      purpose: 'sign_in',
      target: '__INVITED_VALUE__',
      user_id: null,
    }, SYSTEM)
  })

// turystack:end
  it('claims nothing when the person is already a member', async () => {
    const accept = acceptInvitation(bia)
    const refusal = new Error('already member')

    accept.createMembership.execute.mockRejectedValue(refusal)

    await expect(
      accept.acceptInvitation.execute({
        ...PROOF,
        locale: 'en',
        token: '__PROVED_TOKEN__',
        transaction_id: 'transaction-1',
      }),
    ).rejects.toBe(refusal)
    expect(accept.claimInvitation.execute).not.toHaveBeenCalled()
  })

  it('joins nothing when the proof fails', async () => {
    const accept = acceptInvitation(bia)
    const refusal = new Error('invalid credentials')

// turystack:if sign_in_password
    accept.signInWithPassword.execute.mockRejectedValue(refusal)
// turystack:end
// turystack:if !sign_in_password && invitation_code
    accept.consumeCode.execute.mockRejectedValue(refusal)
// turystack:end
// turystack:if !account_form
    accept.findSocialUser.execute.mockRejectedValue(refusal)
// turystack:end

    await expect(
      accept.acceptInvitation.execute({
        ...PROOF,
        locale: 'en',
        token: '__PROVED_TOKEN__',
        transaction_id: 'transaction-1',
      }),
    ).rejects.toBe(refusal)
    expect(accept.createMembership.execute).not.toHaveBeenCalled()
    expect(accept.claimInvitation.execute).not.toHaveBeenCalled()
  })
// turystack:if sign_in_social

  it('lets a provider say who accepts, signing in the account it already opens', async () => {
    const accept = acceptInvitation(bia)

    await expect(
      accept.acceptInvitation.execute({
        locale: 'en',
        social_identity: profile,
        token: '__PROVED_TOKEN__',
        transaction_id: 'transaction-1',
      }),
    ).resolves.toMatchObject({
      method: 'social',
      user_id: bia.user_id,
    })
    expect(accept.findSocialUser.execute).toHaveBeenCalledWith(profile, SYSTEM)
    expect(accept.recordSignIn.execute).toHaveBeenCalledWith({
      user_id: bia.user_id,
    }, SYSTEM)
// turystack:if sign_in_social && email_proof
    expect(accept.createSocialIdentity.execute).not.toHaveBeenCalled()
// turystack:end
    expect(accept.registerUser.execute).not.toHaveBeenCalled()
    expect(accept.claimInvitation.execute).toHaveBeenCalledOnce()
  })

  it('opens the account of someone a provider says who is, with what it says', async () => {
    const accept = acceptInvitation(undefined)

    await accept.acceptInvitation.execute({
      locale: 'pt-br',
// turystack:if invite_to_email && phone_required
      phone: '+5511998877665',
// turystack:end
// turystack:if invite_to_email && sign_up_phone_code
      phone_code: '482913',
// turystack:end
      social_identity: profile,
      time_zone: 'America/Sao_Paulo',
      token: '__PROVED_TOKEN__',
      transaction_id: 'transaction-1',
    })

    expect(accept.registerUser.execute).toHaveBeenCalledWith({
      locale: 'pt-br',
// turystack:if invite_to_email && phone_required
      phone: '+5511998877665',
// turystack:end
// turystack:if !invite_to_email
      phone: '__INVITED_VALUE__',
// turystack:end
      social_identity: profile,
      time_zone: 'America/Sao_Paulo',
    }, SYSTEM)
    expect(accept.claimInvitation.execute).toHaveBeenCalledOnce()
  })
// turystack:if invite_to_email && phone_required

  it('asks for the number no provider vouches for before opening an account', async () => {
    const accept = acceptInvitation(undefined)

    await expect(
      accept.acceptInvitation.execute({
        locale: 'en',
        social_identity: profile,
        token: '__PROVED_TOKEN__',
        transaction_id: 'transaction-1',
      }),
    ).rejects.toThrow(iamExceptions.phoneRequired)
    expect(accept.registerUser.execute).not.toHaveBeenCalled()
    expect(accept.claimInvitation.execute).not.toHaveBeenCalled()
  })
// turystack:end
// turystack:if sign_in_social && email_proof

  it('links the provider to the account of the address it vouches for', async () => {
    const accept = acceptInvitation(bia)

    accept.findSocialUser.execute.mockResolvedValue({
      linkNeeded: true,
      user: bia,
    })
    await accept.acceptInvitation.execute({
      locale: 'en',
      social_identity: profile,
      token: '__PROVED_TOKEN__',
      transaction_id: 'transaction-1',
    })

    expect(accept.createSocialIdentity.execute).toHaveBeenCalledWith({
      profile,
      user_id: bia.user_id,
    }, SYSTEM)
  })
// turystack:end
// turystack:end
})

describe(
  'AcceptInvitationOrchestrator, on the database',
  {
    meta: {
      committed: true,
    },
  },
  () => {
  // The registry the API reads, with the two clients a project is born with.

// turystack:if sign_in_password
  const PASSWORD = 'Sup3rSecret!23'

// turystack:else

// turystack:end
  // The method each project's first way in answers with.
// turystack:if sign_in_password
  const METHOD = 'password'
// turystack:end
// turystack:if !sign_in_password && account_form
  const METHOD = 'code'
// turystack:end
// turystack:if !account_form
  const METHOD = 'social'
// turystack:end

  const oauthService = {
    readTransaction: async (transactionId: string) => ({
      client_id: transactionId === 'backoffice-transaction' ? 'backoffice' : 'console',
    }),
  }

  const notificationService = {
    send: vi.fn().mockResolvedValue(undefined),
  }

  // The renewal that holds the invitation's row while an acceptance arrives.
  @Injectable()
  class InOneTransaction {
    @Transactional()
    run<T>(work: () => Promise<T>): Promise<T> {
      return work()
    }
  }

  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      InOneTransaction,
      AcceptInvitationOrchestrator,
      VerifyOrganizationAdmissionUseCase,
      ClaimInvitationUseCase,
// turystack:if invitation_code || invite_to_email && sign_up_phone_code || account_form && invitation_email_code
      ConsumeOtpUseCase,
// turystack:end
      InviteMemberOrchestrator,
      CreateMembershipUseCase,
      GetAcceptableInvitationUseCase,
// turystack:if !invite_email && !invite_whatsapp
      VerifyInvitationUseCase,
// turystack:end
      FindMembershipUseCase,
      FindUserUseCase,
      GetAssignableRoleUseCase,
      GetOrganizationUseCase,
      GetShippedRoleUseCase,
      GetUserUseCase,
// turystack:if invite_workspace_choice
      GetWorkspaceUseCase,
// turystack:end
      CreateInvitationUseCase,
// turystack:if invitation_code || sign_in_social
      ChangeUserLastSignInUseCase,
// turystack:end
      CreateUserUseCase,
// turystack:if sign_in_social && email_proof
      CreateUserSocialIdentityUseCase,
// turystack:end
// turystack:if sign_in_social
      FindSocialUserUseCase,
// turystack:end
// turystack:if invitation_code || invite_to_email && sign_up_phone_code || account_form && !invite_to_email && invitation_email_code
      CreateOtpUseCase,
// turystack:end
// turystack:if email_verification && !sign_up_phone_code && invitation_code || email_verification && !sign_up_phone_code && sign_in_social
      RevokeSessionsUseCase,
// turystack:end
      SeedIam,
// turystack:if email_verification && !sign_up_phone_code && invitation_code || email_verification && !sign_up_phone_code && sign_in_social
      VerifyUserEmailUseCase,
// turystack:end
// turystack:if sign_in_password
      VerifyUserPasswordUseCase,
// turystack:end
      {
        provide: NotificationService,
        useValue: notificationService,
      },
      {
        provide: OAuthService,
        useValue: oauthService,
      },
      {
        provide: ConfigService,
        useValue: new ConfigService({
          AUTH_APP_URL: 'http://auth.acme.test',
        }),
      },
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let acceptInvitation: AcceptInvitationOrchestrator
  let organization: Organization
// turystack:if invite_workspace_choice
  let workspace: Workspace
// turystack:end
  let actor: Actor

// turystack:if sign_in_social
  function profileOf(email: string): UserSocialIdentityProfile {
    return {
      ...profile,
      email,
      id: `subject-of-${email}`,
    }
  }

// turystack:end
  function register(email: string): Promise<User> {
    const local = email.split('@')[0] ?? ''
    const name = `${local.charAt(0).toUpperCase()}${local.slice(1)} Souza`

    return database.get(CreateUserUseCase).execute({
      ...mockUserContacts(email),
// turystack:if account_form
// turystack:if email_proof && !email_required
      email,
// turystack:end
// turystack:if email_required
      email_verified: true,
// turystack:end
      name,
// turystack:if sign_in_password
      password: PASSWORD,
// turystack:end
// turystack:else
      social_identity: {
        ...profileOf(email),
        name,
      },
// turystack:end
      locale: 'pt-br',
    }, SYSTEM)
  }

// turystack:if !sign_in_password && invitation_code
  // What the person proves their account with: the code sent to their contact.
  async function proofOf(person: User, email: string) {
// turystack:else
  // What the person proves their account with.
// turystack:if account_form && !invitation_identifier
  async function proofOf(_person: User, _email: string) {
// turystack:else
  async function proofOf(_person: User, email: string) {
// turystack:end
// turystack:end
// turystack:if !sign_in_password && invitation_code
    await database.get(CreateOtpUseCase).execute({
      locale: 'en',
      purpose: 'sign_in',
      target: mockUserContact(email),
      user_id: person.user_id,
    }, SYSTEM)

// turystack:end
    return {
// turystack:if account_form && invitation_identifier
      identifier: mockUserContact(email),
// turystack:end
// turystack:if sign_in_password
      password: PASSWORD,
// turystack:end
// turystack:if !sign_in_password && invitation_code
      code: lastMailed(codeTopic, 'code'),
// turystack:end
// turystack:if !account_form
      social_identity: profileOf(email),
// turystack:end
    }
  }

// turystack:if invite_email || invite_whatsapp || invitation_code || invite_to_email && sign_up_phone_code || account_form && !invite_to_email && invitation_email_code
  function lastMailed(topic: unknown, key: 'code' | 'token'): string {
    const call = notificationService.send.mock.calls.findLast(
      ([sent]) => sent === topic,
    )

    return String(call?.[1]?.payload[key])
  }

// turystack:end
// turystack:if invite_to_email && phone_required
  // The number the page asks a new person for.
  async function contactsOf(email: string) {
    const phone = mockPhoneOf(email)
// turystack:if sign_up_phone_code

    await database.get(CreateOtpUseCase).execute({
      locale: 'en',
      purpose: 'sign_up',
      target: phone,
      user_id: null,
    }, SYSTEM)

    return {
      phone,
      phone_code: lastMailed(codeTopic, 'code'),
    }
// turystack:else

    return {
      phone,
    }
// turystack:end
  }

// turystack:end
// turystack:if account_form && !invite_to_email && invitation_email
  // The address the page asks a new person for.
  async function contactsOf(email: string) {
// turystack:if invitation_email_code
    await database.get(CreateOtpUseCase).execute({
      locale: 'en',
      purpose: 'sign_up',
      target: email,
      user_id: null,
    }, SYSTEM)

    return {
      email,
      email_code: lastMailed(codeTopic, 'code'),
    }
// turystack:else
    return {
      email,
    }
// turystack:end
  }

// turystack:end
  // The link the invitee opens: the token mailed when the owner invited them.
// turystack:if invite_workspace_choice
  async function invite(email: string, workspaceId: PrefixedId<'wks'> | null = null) {
// turystack:else
  async function invite(email: string) {
// turystack:end
    const member = await database.get(GetShippedRoleUseCase).execute({
      key: 'member',
    }, SYSTEM)

// turystack:if invite_email || invite_whatsapp
    await database.get(InviteMemberOrchestrator).execute({
// turystack:else
    const issued = await database.get(InviteMemberOrchestrator).execute({
// turystack:end
      actor,
// turystack:if invite_to_email
      email,
// turystack:else
      phone: mockPhoneOf(email.toLowerCase()),
// turystack:end
      organization_id: organization.organization_id,
      role_id: member.role_id,
// turystack:if invite_workspace_choice
      workspace_id: workspaceId,
// turystack:end
    }, SYSTEM)

// turystack:if invite_email || invite_whatsapp
    return {
      member,
      token: lastMailed(invitationTopic, 'token'),
    }
// turystack:else
    // Handed by whoever invites, the link proves no contact until its code comes back.
    const proved = await database.get(VerifyInvitationUseCase).execute({
// turystack:if invite_to_email
      contact: email.toLowerCase(),
// turystack:else
      contact: mockPhoneOf(email.toLowerCase()),
// turystack:end
      invitation_id: issued.invitation_id,
      token: String(new URL(issued.link).searchParams.get('token')),
    }, SYSTEM)

    return {
      member,
      token: proved.invitation_token,
    }
// turystack:end
  }


  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    acceptInvitation = database.get(AcceptInvitationOrchestrator)

    notificationService.send.mockClear()
    organization = await database.repository('iam_organization').insert({
      kind: 'customer',
      name: 'Acme Viagens',
      slug: 'acme-viagens',
    }, SYSTEM)
// turystack:if invite_workspace_choice
    workspace = await database.repository('iam_workspace').insert({
      is_default: false,
      name: 'Operações',
      organization_id: organization.organization_id,
      slug: 'operacoes',
    }, SYSTEM)
// turystack:end

    const owner = await register('ana@acme.test')

    actor = {
      permissions: Role.grantedKeys(
        PERMISSIONS.filter((permission) => permission.audience === 'console').map(
          (permission) => permission.key,
        ),
      ),
      user_id: owner.user_id,
    }
  })

  databaseTest('joins nobody through the backoffice: the invitation stays open and no account is opened', async () => {
    const { token } = await invite('bia@acme.test')

    await expect(
      acceptInvitation.execute({
        ...NEWCOMER,
        locale: 'pt-br',
        token,
        transaction_id: 'backoffice-transaction',
      }),
    ).rejects.toThrow(iamExceptions.organizationOutsideClient)

    const people = await database.repository('iam_user').findMany({ ...SYSTEM,
      where: (fields, { eq }) => eq(fields.name, 'Bia Souza'),
    })
    const [invitation] = await database.repository('iam_invitation').findMany(SYSTEM)

    expect(people).toEqual([])
    expect(invitation?.accepted_at ?? null).toBeNull()
  })

// turystack:if invite_workspace_choice
  databaseTest('signs up a new person from the link, as a member of the workspace invited to', async () => {
    const { member, token } = await invite('Bia@Acme.test', workspace.workspace_id)
// turystack:else
  databaseTest('signs up a new person from the link, as a member of the organization', async () => {
    const { member, token } = await invite('Bia@Acme.test')
// turystack:end

// turystack:if invite_to_email && phone_required || account_form && !invite_to_email && invitation_email
    const contacts = await contactsOf('bia@acme.test')
// turystack:end
    const accepted = await acceptInvitation.execute({
// turystack:if invite_to_email && phone_required || account_form && !invite_to_email && invitation_email
      ...contacts,
// turystack:end
      ...NEWCOMER,
      locale: 'pt-br',
      time_zone: 'America/Sao_Paulo',
      token,
      transaction_id: 'console-transaction',
    })
    const user = await database.repository('iam_user').findById(accepted.user_id, SYSTEM)
    const memberships = await database.repository('iam_membership').findMany({ ...SYSTEM,
      where: (fields, { eq }) => eq(fields.user_id, accepted.user_id),
    })
    const [invitation] = await database.repository('iam_invitation').findMany(SYSTEM)

    expect(accepted).toEqual({
      method: METHOD,
      organization_id: organization.organization_id,
// turystack:if sign_in_password
      password_changed_at: user?.password_changed_at,
// turystack:end
      user_id: accepted.user_id,
// turystack:if invite_workspace_choice
      workspace_id: workspace.workspace_id,
// turystack:else
      workspace_id: null,
// turystack:end
    })
    expect(user).toMatchObject({
// turystack:if invite_to_email || invitation_email || email && !account_form
      email: 'bia@acme.test',
// turystack:end
      name: 'Bia Souza',
      time_zone: 'America/Sao_Paulo',
    })
// turystack:if invite_to_email || invitation_email_code || email && !account_form
    expect(user?.email_verified_at).toBeInstanceOf(Date)
// turystack:end
    expect(memberships).toEqual([
      expect.objectContaining({
        organization_id: organization.organization_id,
        role_id: member.role_id,
        status: 'active',
// turystack:if invite_workspace_choice
        workspace_id: workspace.workspace_id,
// turystack:else
        workspace_id: null,
// turystack:end
      }),
    ])
    expect(invitation).toMatchObject({
      status: 'accepted',
      user_id: accepted.user_id,
    })
    await expect(
      acceptInvitation.execute({
        ...NEWCOMER,
        locale: 'pt-br',
        token,
        transaction_id: 'console-transaction',
      }),
    ).rejects.toThrow(iamExceptions.invitationNotAcceptable)
  })

// turystack:if sign_in_password
  databaseTest('lets a person with an account join by their password', async () => {
    const bia = await register('bia@acme.test')
    const { token } = await invite('bia@acme.test')

    await expect(
      acceptInvitation.execute({
// turystack:if invitation_identifier
        identifier: mockUserContact('bia@acme.test'),
// turystack:end
        locale: 'en',
        password: PASSWORD,
        token,
        transaction_id: 'console-transaction',
      }),
    ).resolves.toEqual({
      method: 'password',
      organization_id: organization.organization_id,
      password_changed_at: bia.password_changed_at,
      user_id: bia.user_id,
      workspace_id: null,
    })
    expect(
      await database.repository('iam_membership').count({ ...SYSTEM,
        where: (fields, { eq }) => eq(fields.user_id, bia.user_id),
      }),
    ).toBe(1)
  })

// turystack:end
// turystack:if invitation_code
  databaseTest('lets a person with an account join by the code sent to their contact', async () => {
    const bia = await register('bia@acme.test')
    const { token } = await invite('bia@acme.test')

    await database.get(CreateOtpUseCase).execute({
      locale: 'en',
      purpose: 'sign_in',
      target: mockUserContact('bia@acme.test'),
      user_id: bia.user_id,
    }, SYSTEM)

    await expect(
      acceptInvitation.execute({
// turystack:if invitation_identifier
        identifier: mockUserContact('bia@acme.test'),
// turystack:end
        code: lastMailed(codeTopic, 'code'),
        locale: 'en',
        token,
        transaction_id: 'console-transaction',
      }),
    ).resolves.toMatchObject({
      method: 'code',
      user_id: bia.user_id,
    })

    const [invitation] = await database.repository('iam_invitation').findMany(SYSTEM)

    expect(invitation).toMatchObject({
      status: 'accepted',
      user_id: bia.user_id,
    })
  })

// turystack:end
// turystack:if email_verification && !sign_up_phone_code && invitation_code
  databaseTest('takes the account from whoever opened it unproved, when the invitee joins by code', async () => {
    const squatted = await database.get(CreateUserUseCase).execute({
      email: 'bia@acme.test',
      locale: 'en',
      name: 'Not Bia',
      password: PASSWORD,
    }, SYSTEM)
    const { token } = await invite('bia@acme.test')

    await database.get(CreateOtpUseCase).execute({
      locale: 'en',
      purpose: 'sign_in',
      target: 'bia@acme.test',
      user_id: squatted.user_id,
    }, SYSTEM)
    await acceptInvitation.execute({
      code: lastMailed(codeTopic, 'code'),
// turystack:if !invite_to_email
      identifier: 'bia@acme.test',
// turystack:end
      locale: 'en',
      token,
      transaction_id: 'console-transaction',
    })

    const owner = await database.repository('iam_user').findById(squatted.user_id, SYSTEM)

    expect(owner?.isEmailVerified()).toBe(true)
    expect(owner?.hasPassword()).toBe(false)
    expect(owner?.password_changed_at).not.toEqual(squatted.password_changed_at)
  })

// turystack:end
// turystack:if sign_in_password
  databaseTest('refuses a wrong password, and leaves the offer open', async () => {
    await register('bia@acme.test')

    const { token } = await invite('bia@acme.test')

    await expect(
      acceptInvitation.execute({
// turystack:if invitation_identifier
        identifier: mockUserContact('bia@acme.test'),
// turystack:end
        locale: 'en',
        password: 'not-the-password',
        token,
        transaction_id: 'console-transaction',
      }),
    ).rejects.toThrow(iamExceptions.invalidCredentials)

    const [invitation] = await database.repository('iam_invitation').findMany(SYSTEM)

    expect(invitation?.status).toBe('pending')
    expect(await database.repository('iam_membership').count(SYSTEM)).toBe(0)
  })

// turystack:end
  databaseTest('refuses a person who became a member after the invitation, and leaves the offer open', async () => {
    const bia = await register('bia@acme.test')
    const { member, token } = await invite('bia@acme.test')

    await database.get(CreateMembershipUseCase).execute({
      organization_id: organization.organization_id,
      role_id: member.role_id,
      user_id: bia.user_id,
      workspace_id: null,
    }, SYSTEM)

    const proof = await proofOf(bia, 'bia@acme.test')

    await expect(
      acceptInvitation.execute({
        ...proof,
        locale: 'en',
        token,
        transaction_id: 'console-transaction',
      }),
    ).rejects.toThrow(iamExceptions.alreadyMember)

    const [invitation] = await database.repository('iam_invitation').findMany(SYSTEM)

    expect(invitation?.status).toBe('pending')
  })

// turystack:if sign_in_social
  databaseTest('joins whoever a provider says, whatever the address it vouches for', async () => {
    const { token } = await invite('bia@acme.test')
// turystack:if invite_to_email && phone_required
    const contacts = await contactsOf('carla@acme.test')
// turystack:end
    const accepted = await acceptInvitation.execute({
// turystack:if invite_to_email && phone_required
      ...contacts,
// turystack:end
      locale: 'pt-br',
      social_identity: profileOf('carla@acme.test'),
      token,
      transaction_id: 'console-transaction',
    })
    const [invitation] = await database.repository('iam_invitation').findMany(SYSTEM)
    const identities = await database
      .repository('iam_user_social_identity')
      .findMany({ ...SYSTEM,
        where: (fields, { eq }) => eq(fields.user_id, accepted.user_id),
      })

    expect(accepted.method).toBe('social')
    expect(invitation).toMatchObject({
      status: 'accepted',
      user_id: accepted.user_id,
    })
    expect(identities).toEqual([
      expect.objectContaining({
        provider: '__SOCIAL_PROVIDER__',
        provider_user_id: 'subject-of-carla@acme.test',
      }),
    ])
  })

// turystack:end
  databaseTest('refuses the old link when a new one took its place while the acceptance waited', async () => {
    const { token } = await invite('bia@acme.test')
    const invitationRepository = database.repository('iam_invitation')
    let confirmHeld: () => void = () => undefined
    let release: () => void = () => undefined
    const held = new Promise<void>((resolve) => {
      confirmHeld = resolve
    })
    const released = new Promise<void>((resolve) => {
      release = resolve
    })
    const renewal = database.get(InOneTransaction).run(async () => {
      await invitationRepository.updateMany({ ...SYSTEM,
        data: {
          token_hash: Invitation.hashToken('the-new-token'),
        },
        where: (fields, { eq }) => eq(fields.status, 'pending'),
      })
      confirmHeld()
      await released
    })

    await held

    const refused = expect(
      acceptInvitation.execute({
        ...NEWCOMER,
        locale: 'pt-br',
        token,
        transaction_id: 'console-transaction',
      }),
    ).rejects.toThrow(iamExceptions.invitationNotAcceptable)

    await vi.waitFor(async () => {
      const [activity] = await invitationRepository.raw(
        sql`select count(*)::int as waiting from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'`,
        {
          unscoped: true,
        },
      )

      expect(Number(activity?.waiting)).toBe(1)
    }).finally(release)
    await refused
    await renewal
    expect(await database.repository('iam_membership').count(SYSTEM)).toBe(0)
  })
// turystack:if invite_to_email || phone_required

  databaseTest('refuses to invite an address that is already a member', async () => {
    const bia = await register('bia@acme.test')
    const member = await database.get(GetShippedRoleUseCase).execute({
      key: 'member',
    }, SYSTEM)

    await database.get(CreateMembershipUseCase).execute({
      organization_id: organization.organization_id,
      role_id: member.role_id,
      user_id: bia.user_id,
      workspace_id: null,
    }, SYSTEM)

    await expect(invite('bia@acme.test')).rejects.toThrow(
      iamExceptions.alreadyMember,
    )
    expect(await database.repository('iam_invitation').count(SYSTEM)).toBe(0)
  })
// turystack:end
  },
)
