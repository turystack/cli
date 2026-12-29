// turystack:file-if sign_in_social
import { systemReader } from '@turystack/nestjs-context'
import { describe, expect, it, vi } from 'vitest'

import { iamExceptions } from '@/support/iam.exceptions.js'

// turystack:if open_sign_up
import { CUSTOMER_ROLE_KEY, mockRole } from '@/entities/role/index.js'
// turystack:end
import { mockUser } from '@/entities/user/index.js'
// turystack:if open_sign_up
import { mockUserRole } from '@/entities/user-role/index.js'
// turystack:end
import { SignInWithProviderOrchestrator } from '@/orchestrators/user/sign-in-with-provider/index.js'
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
import type { CreateUserRoleUseCase } from '@/use-cases/user-role/create-user-role/index.js'
// turystack:end
// turystack:if open_sign_up
import type { CreateUserUseCase } from '@/use-cases/user/create-user/index.js'
// turystack:end
import type {
  FindSocialUserUseCase,
  FoundSocialUser,
} from '@/use-cases/user/find-social-user/index.js'
// turystack:if contact_claim && email_proof
import type { VerifyUserContactUseCase } from '@/use-cases/user/verify-user-contact/index.js'
// turystack:end
// turystack:if email_verification && !sign_up_phone_code
import type { VerifyUserEmailUseCase } from '@/use-cases/user/verify-user-email/index.js'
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
  const customer = mockRole({
    audience: 'customer',
    key: CUSTOMER_ROLE_KEY,
  })
// turystack:end
  const resolveSocialUser = {
    execute: vi.fn().mockResolvedValue(found),
  }
// turystack:if email_proof
  const createUserSocialIdentity = {
    execute: vi.fn().mockResolvedValue(undefined),
  }
// turystack:end
// turystack:if contact_claim && email_proof
  const verifyContact = {
    execute: vi.fn().mockResolvedValue(user),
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
  const getShippedRole = {
    execute: vi.fn().mockResolvedValue(customer),
  }
  const createUserRole = {
    execute: vi.fn().mockResolvedValue(mockUserRole()),
  }
// turystack:end

  return {
// turystack:if open_sign_up
    admitSignUp,
// turystack:if sign_up_phone_code
    consumeCode,
// turystack:end
// turystack:end
// turystack:if open_sign_up
    createUserRole,
// turystack:end
// turystack:if email_proof
    createUserSocialIdentity,
// turystack:end
// turystack:if open_sign_up
    customer,
    getShippedRole,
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
// turystack:if contact_claim && email_proof
      verifyContact as unknown as VerifyUserContactUseCase,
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
      getShippedRole as unknown as GetShippedRoleUseCase,
      createUserRole as unknown as CreateUserRoleUseCase,
// turystack:end
    ),
    user,
// turystack:if contact_claim && email_proof
    verifyContact,
// turystack:end
// turystack:if email_verification && !sign_up_phone_code
    verifyEmail,
// turystack:end
  }
}

describe('SignInWithProviderOrchestrator', () => {
  it('signs in the account the provider identity resolves to, opening nothing', async () => {
    const ana = mockUser()
    const {
// turystack:if open_sign_up
      admitSignUp,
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

    await expect(orchestrator.execute(input)).resolves.toBe(ana)
    expect(resolveSocialUser.execute).toHaveBeenCalledWith(profile, SYSTEM)
// turystack:if email_proof
    expect(createUserSocialIdentity.execute).not.toHaveBeenCalled()
// turystack:end
// turystack:if open_sign_up
    expect(registerUser.execute).not.toHaveBeenCalled()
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
// turystack:if contact_claim
      user,
      verifyContact,
// turystack:end
// turystack:if email_verification && !sign_up_phone_code
      verifyEmail,
// turystack:end
    } = signInWithProvider({
      linkNeeded: true,
      user: ana,
    })

// turystack:if contact_claim
    await expect(orchestrator.execute(input)).resolves.toBe(user)
    expect(verifyContact.execute).toHaveBeenCalledWith({
// turystack:if phone_proof
      channel: 'email',
// turystack:end
      user_id: ana.user_id,
    }, SYSTEM)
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
  it('opens an account for a new identity, with the customers’ role', async () => {
    const {
      admitSignUp,
// turystack:if sign_up_phone_code
      consumeCode,
// turystack:end
      createUserRole,
      customer,
      getShippedRole,
      registerUser,
      signInWithProvider: orchestrator,
      user,
    } = signInWithProvider(undefined)

    await expect(orchestrator.execute(input)).resolves.toBe(user)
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
    expect(getShippedRole.execute).toHaveBeenCalledWith({
      key: CUSTOMER_ROLE_KEY,
    }, SYSTEM)
    expect(createUserRole.execute).toHaveBeenCalledWith({
      role: customer,
      user_id: user.user_id,
    }, SYSTEM)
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
  it('opens no account for a new identity through the team’s application', async () => {
    const {
      admitSignUp,
      registerUser,
      signInWithProvider: orchestrator,
    } = signInWithProvider(undefined)

    admitSignUp.execute.mockRejectedValue(new iamExceptions.signUpClosed())

    await expect(orchestrator.execute(input)).rejects.toThrow(
      iamExceptions.signUpClosed,
    )
    expect(registerUser.execute).not.toHaveBeenCalled()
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
