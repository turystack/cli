// turystack:file-if workspaces && sign_in_social
import { systemReader } from '@turystack/nestjs-context'
import { describe, expect, it, vi } from 'vitest'

import { iamExceptions } from '@/support/iam.exceptions.js'

// turystack:if open_sign_up
import { mockMembership } from '@/entities/membership/index.js'
import { mockOrganization } from '@/entities/organization/index.js'
import { FOUNDER_ROLE_KEY, mockRole } from '@/entities/role/index.js'
// turystack:end
import { mockUser } from '@/entities/user/index.js'
// turystack:if open_sign_up
import { mockWorkspace } from '@/entities/workspace/index.js'
// turystack:end
import { SignInWithProviderOrchestrator } from '@/orchestrators/user/sign-in-with-provider/index.js'
// turystack:if open_sign_up
import type { CreateMembershipUseCase } from '@/use-cases/membership/create-membership/index.js'
import type { ListCustomerMembershipsByUserIdUseCase } from '@/use-cases/membership/list-customer-memberships-by-user-id/index.js'
import type { CreateOrganizationUseCase } from '@/use-cases/organization/create-organization/index.js'
// turystack:end
// turystack:if open_sign_up
import type { GetShippedRoleUseCase } from '@/use-cases/role/get-shipped-role/index.js'
// turystack:end
// turystack:if email_verification && !sign_up_phone_code
import type { RevokeSessionsUseCase } from '@/use-cases/session/revoke-sessions/index.js'
// turystack:end
// turystack:if open_sign_up && sign_up_phone_code
import type { ConsumeOtpUseCase } from '@/use-cases/otp/consume-otp/index.js'
// turystack:end
// turystack:if open_sign_up
import type { VerifySignUpClientUseCase } from '@/use-cases/session/verify-sign-up-client/index.js'
// turystack:end
// turystack:if email_proof
import type { CreateUserSocialIdentityUseCase } from '@/use-cases/user-social-identity/create-user-social-identity/index.js'
// turystack:end
// turystack:if open_sign_up
import type { ChangeUserLastSignInUseCase } from '@/use-cases/user/change-user-last-sign-in/index.js'
import type { CreateUserUseCase } from '@/use-cases/user/create-user/index.js'
// turystack:end
import type {
  FindSocialUserUseCase,
  FoundSocialUser,
} from '@/use-cases/user/find-social-user/index.js'
// turystack:if email_verification && !sign_up_phone_code
import type { VerifyUserEmailUseCase } from '@/use-cases/user/verify-user-email/index.js'
// turystack:end
// turystack:if open_sign_up
import type { CreateWorkspaceUseCase } from '@/use-cases/workspace/create-workspace/index.js'
// turystack:end

const SYSTEM = {
  reader: systemReader(),
}


// Loaded through the use-cases this composes, which the spec stands in for.
vi.mock('__SCOPE__/oauth-clients', () => ({
  getClient: () => undefined,
}))

const profile = {
  email: 'ana@acme.test',
  email_verified: true,
  id: '104729183746501928374',
  name: 'Ana Ribeiro',
  provider: '__SOCIAL_PROVIDER__',
} as const

// turystack:if open_sign_up
const input: Parameters<SignInWithProviderOrchestrator['execute']>[0] = {
  ...profile,
  locale: 'pt-br',
// turystack:if phone_required
  phone: '+5511998877665',
// turystack:end
// turystack:if sign_up_phone_code
  phone_code: '482913',
// turystack:end
  time_zone: 'America/Sao_Paulo',
  transaction_id: 'transaction-1',
} as const
// turystack:else
const input = profile
// turystack:end

function signInWithProvider(found: FoundSocialUser | undefined) {
  const user = mockUser()
// turystack:if open_sign_up
  const organization = mockOrganization({
    name: 'Ana Ribeiro',
  })
  const founder = mockRole()
// turystack:end
  const resolveSocialUser = {
    execute: vi.fn().mockResolvedValue(found),
  }
// turystack:if email_proof
  const createUserSocialIdentity = {
    execute: vi.fn().mockResolvedValue(undefined),
  }
// turystack:end
// turystack:if email_verification && !sign_up_phone_code
  const verifyEmail = {
    execute: vi.fn().mockResolvedValue(user),
  }
  const revokeSessions = {
    execute: vi.fn().mockResolvedValue({
      revoked: 1,
    }),
  }
// turystack:end
// turystack:if open_sign_up
// turystack:if sign_up_phone_code
  const consumeCode = {
    execute: vi.fn().mockResolvedValue({
      user_id: null,
    }),
  }
// turystack:end
  const admitSignUp = {
    execute: vi.fn().mockResolvedValue(undefined),
  }
  const registerUser = {
    execute: vi.fn().mockResolvedValue(user),
  }
  const createOrganization = {
    execute: vi.fn().mockResolvedValue(organization),
  }
  const getShippedRole = {
    execute: vi.fn().mockResolvedValue(founder),
  }
  const createWorkspace = {
    execute: vi.fn().mockResolvedValue(mockWorkspace()),
  }
  const listCustomerMembershipsByUserId = {
    execute: vi.fn().mockResolvedValue([]),
  }
  const changeLastSignIn = {
    execute: vi.fn().mockResolvedValue(found?.user),
  }
  const createMembership = {
    execute: vi.fn().mockResolvedValue(mockMembership()),
  }
// turystack:end

  return {
// turystack:if open_sign_up
    admitSignUp,
    changeLastSignIn,
// turystack:if sign_up_phone_code
    consumeCode,
// turystack:end
// turystack:end
// turystack:if open_sign_up
    createMembership,
    createOrganization,
// turystack:end
// turystack:if email_proof
    createUserSocialIdentity,
// turystack:end
// turystack:if open_sign_up
    createWorkspace,
// turystack:end
// turystack:if open_sign_up
    listCustomerMembershipsByUserId,
    founder,
    getShippedRole,
    organization,
    registerUser,
// turystack:end
    resolveSocialUser,
// turystack:if email_verification && !sign_up_phone_code
    revokeSessions,
// turystack:end
    signInWithProvider: new SignInWithProviderOrchestrator(
      resolveSocialUser as unknown as FindSocialUserUseCase,
// turystack:if email_proof
      createUserSocialIdentity as unknown as CreateUserSocialIdentityUseCase,
// turystack:end
// turystack:if email_verification && !sign_up_phone_code
      verifyEmail as unknown as VerifyUserEmailUseCase,
      revokeSessions as unknown as RevokeSessionsUseCase,
// turystack:end
// turystack:if open_sign_up
// turystack:if sign_up_phone_code
      consumeCode as unknown as ConsumeOtpUseCase,
// turystack:end
      admitSignUp as unknown as VerifySignUpClientUseCase,
      registerUser as unknown as CreateUserUseCase,
      createOrganization as unknown as CreateOrganizationUseCase,
      getShippedRole as unknown as GetShippedRoleUseCase,
      createWorkspace as unknown as CreateWorkspaceUseCase,
      listCustomerMembershipsByUserId as unknown as ListCustomerMembershipsByUserIdUseCase,
      changeLastSignIn as unknown as ChangeUserLastSignInUseCase,
      createMembership as unknown as CreateMembershipUseCase,
// turystack:end
    ),
    user,
// turystack:if email_verification && !sign_up_phone_code
    verifyEmail,
// turystack:end
  }
}

describe('SignInWithProviderOrchestrator', () => {
  it('signs in the account the provider identity resolves to, founding nothing', async () => {
    const ana = mockUser()
    const {
// turystack:if open_sign_up
      admitSignUp,
      createOrganization,
// turystack:end
// turystack:if email_proof
      createUserSocialIdentity,
// turystack:end
// turystack:if open_sign_up
      registerUser,
// turystack:end
      resolveSocialUser,
      signInWithProvider: orchestrator,
    } = signInWithProvider({
      linkNeeded: false,
      user: ana,
    })

// turystack:if open_sign_up
    await expect(orchestrator.execute(input)).resolves.toEqual({
      account_existed: false,
      user: ana,
    })
// turystack:else
    await expect(orchestrator.execute(input)).resolves.toBe(ana)
// turystack:end
    expect(resolveSocialUser.execute).toHaveBeenCalledWith(profile, SYSTEM)
// turystack:if email_proof
    expect(createUserSocialIdentity.execute).not.toHaveBeenCalled()
// turystack:end
// turystack:if open_sign_up
    expect(registerUser.execute).not.toHaveBeenCalled()
    expect(createOrganization.execute).not.toHaveBeenCalled()
    expect(admitSignUp.execute).not.toHaveBeenCalled()
// turystack:end
  })

// turystack:if email_proof
  it('links the identity to the account holding the vouched address, then signs it in', async () => {
    const ana = mockUser({
      email_verified_at: new Date('2026-09-02T10:00:00.000Z'),
    })
    const {
      createUserSocialIdentity,
// turystack:if open_sign_up
      registerUser,
// turystack:end
// turystack:if email_verification && !sign_up_phone_code
      revokeSessions,
// turystack:end
      signInWithProvider: orchestrator,
// turystack:if email_verification && !sign_up_phone_code
      verifyEmail,
// turystack:end
    } = signInWithProvider({
      linkNeeded: true,
      user: ana,
    })

// turystack:if open_sign_up
    await expect(orchestrator.execute(input)).resolves.toEqual({
      account_existed: false,
      user: ana,
    })
// turystack:else
    await expect(orchestrator.execute(input)).resolves.toBe(ana)
// turystack:end
    expect(createUserSocialIdentity.execute).toHaveBeenCalledWith({
      profile,
      user_id: ana.user_id,
    }, SYSTEM)
// turystack:if open_sign_up
    expect(registerUser.execute).not.toHaveBeenCalled()
// turystack:end
// turystack:if email_verification && !sign_up_phone_code
    expect(verifyEmail.execute).not.toHaveBeenCalled()
    expect(revokeSessions.execute).not.toHaveBeenCalled()
// turystack:end
  })

// turystack:end
// turystack:if email_verification && !sign_up_phone_code
  it('takes the account from whoever opened it without proving the address: password dropped, sessions ended', async () => {
    const ana = mockUser({
      email_verified_at: null,
    })
    const {
      revokeSessions,
      signInWithProvider: orchestrator,
      verifyEmail,
    } = signInWithProvider({
      linkNeeded: true,
      user: ana,
    })

    await orchestrator.execute(input)

    expect(verifyEmail.execute).toHaveBeenCalledWith({
      drop_password: true,
      user_id: ana.user_id,
    }, SYSTEM)
    expect(revokeSessions.execute).toHaveBeenCalledWith({
      reason: 'password_changed',
      user_id: ana.user_id,
    }, SYSTEM)
  })

// turystack:end
// turystack:if open_sign_up
  it('opens an account for a new identity and founds its organization, named after the person, with them as owner', async () => {
    const {
      admitSignUp,
// turystack:if sign_up_phone_code
      consumeCode,
// turystack:end
      createMembership,
      createOrganization,
      createWorkspace,
      founder,
      getShippedRole,
      organization,
      registerUser,
      signInWithProvider: orchestrator,
      user,
    } = signInWithProvider(undefined)

    await expect(orchestrator.execute(input)).resolves.toEqual({
      account_existed: false,
      organization_id: organization.organization_id,
      user,
    })
    expect(admitSignUp.execute).toHaveBeenCalledWith({
      transaction_id: 'transaction-1',
    })
// turystack:if sign_up_phone_code
    expect(consumeCode.execute).toHaveBeenCalledWith({
      code: '482913',
      purpose: 'sign_up',
      target: '+5511998877665',
    }, SYSTEM)
// turystack:end
    expect(registerUser.execute).toHaveBeenCalledWith({
      locale: 'pt-br',
// turystack:if phone_required
      phone: '+5511998877665',
// turystack:end
      social_identity: profile,
      time_zone: 'America/Sao_Paulo',
    }, SYSTEM)
    expect(createOrganization.execute).toHaveBeenCalledWith({
      name: user.name,
    }, SYSTEM)
    expect(getShippedRole.execute).toHaveBeenCalledWith({
      key: FOUNDER_ROLE_KEY,
    }, SYSTEM)
    expect(createWorkspace.execute).toHaveBeenCalledWith({
      is_default: true,
      name: organization.name,
      organization_id: organization.organization_id,
    }, SYSTEM)
    expect(createMembership.execute).toHaveBeenCalledWith({
      organization_id: organization.organization_id,
      role_id: founder.role_id,
      user_id: user.user_id,
    }, SYSTEM)
  })

  it('founds an organization for an account that belongs to no customer, asked for on the sign-up', async () => {
    const ana = mockUser()
    const {
      admitSignUp,
      changeLastSignIn,
      createMembership,
      createOrganization,
      listCustomerMembershipsByUserId,
      founder,
      organization,
      registerUser,
      signInWithProvider: orchestrator,
    } = signInWithProvider({
      linkNeeded: false,
      user: ana,
    })

    await expect(
      orchestrator.execute({
        ...input,
        sign_up: true,
      }),
    ).resolves.toEqual({
      account_existed: true,
      organization_id: organization.organization_id,
      user: ana,
    })
    expect(admitSignUp.execute).toHaveBeenCalledWith({
      transaction_id: 'transaction-1',
    })
    expect(registerUser.execute).not.toHaveBeenCalled()
    expect(createOrganization.execute).toHaveBeenCalledWith({
      name: ana.name,
    }, SYSTEM)
    expect(createMembership.execute).toHaveBeenCalledWith({
      organization_id: organization.organization_id,
      role_id: founder.role_id,
      user_id: ana.user_id,
    }, SYSTEM)
    // The write that makes a repeated request wait comes before the read that finds the organization.
    expect(changeLastSignIn.execute.mock.invocationCallOrder[0]).toBeLessThan(
      listCustomerMembershipsByUserId.execute.mock.invocationCallOrder[0] ?? 0,
    )
  })

  it('founds nothing on the sign-up for who already belongs to a customer: a repeated request signs in', async () => {
    const ana = mockUser()
    const {
      createOrganization,
      listCustomerMembershipsByUserId,
      signInWithProvider: orchestrator,
    } = signInWithProvider({
      linkNeeded: false,
      user: ana,
    })

    listCustomerMembershipsByUserId.execute.mockResolvedValue([
      mockMembership(),
    ])

    await expect(
      orchestrator.execute({
        ...input,
        sign_up: true,
      }),
    ).resolves.toEqual({
      account_existed: false,
      user: ana,
    })
    expect(createOrganization.execute).not.toHaveBeenCalled()
  })

// turystack:if phone_required
  it('asks a new person for the number the provider does not say, and opens nothing', async () => {
    const { registerUser, signInWithProvider: orchestrator } =
      signInWithProvider(undefined)

    await expect(
      orchestrator.execute({
        ...input,
        phone: undefined,
      }),
    ).rejects.toThrow(iamExceptions.phoneRequired)
    expect(registerUser.execute).not.toHaveBeenCalled()
  })

// turystack:end
  it('opens no account for a new identity through a client that founds no organization', async () => {
    const {
      admitSignUp,
      createOrganization,
      registerUser,
      signInWithProvider: orchestrator,
    } = signInWithProvider(undefined)

    admitSignUp.execute.mockRejectedValue(new iamExceptions.signUpClosed())

    await expect(orchestrator.execute(input)).rejects.toThrow(
      iamExceptions.signUpClosed,
    )
    expect(registerUser.execute).not.toHaveBeenCalled()
    expect(createOrganization.execute).not.toHaveBeenCalled()
  })

// turystack:else
  it('opens no account: an identity none holds is refused', async () => {
    const { signInWithProvider: orchestrator } = signInWithProvider(undefined)

    await expect(orchestrator.execute(input)).rejects.toThrow(
      iamExceptions.signUpClosed,
    )
  })

// turystack:end
  it('opens nothing when the identity belongs to a removed account', async () => {
    const {
// turystack:if open_sign_up
      registerUser,
// turystack:end
      resolveSocialUser,
      signInWithProvider: orchestrator,
    } = signInWithProvider(undefined)

    resolveSocialUser.execute.mockRejectedValue(
      new iamExceptions.invalidCredentials(),
    )

    await expect(orchestrator.execute(input)).rejects.toThrow(
      iamExceptions.invalidCredentials,
    )
// turystack:if open_sign_up
    expect(registerUser.execute).not.toHaveBeenCalled()
// turystack:end
  })
})
