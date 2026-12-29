// turystack:file-if sign_in_code
import { systemReader } from '@turystack/nestjs-context'
import { describe, expect, it, vi } from 'vitest'

import { iamExceptions } from '@/support/iam.exceptions.js'

import { mockOtp } from '@/entities/otp/index.js'
import { mockUser, mockUserContact, mockUserIdentifier } from '@/entities/user/index.js'
import { SignInWithCodeOrchestrator } from '@/orchestrators/session/sign-in-with-code/index.js'
import type { ConsumeOtpUseCase } from '@/use-cases/otp/consume-otp/index.js'
// turystack:if email_verification && !sign_up_phone_code
import type { RevokeSessionsUseCase } from '@/use-cases/session/revoke-sessions/index.js'
// turystack:end
import type { ChangeUserLastSignInUseCase } from '@/use-cases/user/change-user-last-sign-in/index.js'
// turystack:if email_verification && !sign_up_phone_code
import type { GetUserUseCase } from '@/use-cases/user/get-user/index.js'
import type { VerifyUserEmailUseCase } from '@/use-cases/user/verify-user-email/index.js'
// turystack:end
// turystack:if contact_claim
import type { VerifyUserContactUseCase } from '@/use-cases/user/verify-user-contact/index.js'
// turystack:end

const SYSTEM = {
  reader: systemReader(),
}


// turystack:if email_verification && !sign_up_phone_code
const VERIFIED_AT = new Date('2026-09-02T10:00:00.000Z')

function signInWithCode(emailVerifiedAt: Date | null = VERIFIED_AT) {
// turystack:else
function signInWithCode() {
// turystack:end
  const otp = mockOtp()
// turystack:if email_verification && !sign_up_phone_code
  const user = mockUser({
    email_verified_at: emailVerifiedAt,
  })
  const getUser = {
    execute: vi.fn().mockResolvedValue(user),
  }
  const verifyEmail = {
    execute: vi.fn().mockResolvedValue(user),
  }
  const revokeSessions = {
    execute: vi.fn().mockResolvedValue({
      revoked: 1,
    }),
  }
// turystack:else
  const user = mockUser()
// turystack:end
  const consumeCode = {
    execute: vi.fn().mockResolvedValue(otp),
  }
  const recordSignIn = {
    execute: vi.fn().mockResolvedValue(user),
  }
// turystack:if contact_claim
  const verifyContact = {
    execute: vi.fn().mockResolvedValue(mockUser()),
  }
// turystack:end

  return {
    consumeCode,
// turystack:if contact_claim
    otp,
// turystack:end
    recordSignIn,
// turystack:if email_verification && !sign_up_phone_code
    revokeSessions,
// turystack:end
    signInWithCode: new SignInWithCodeOrchestrator(
      consumeCode as unknown as ConsumeOtpUseCase,
// turystack:if email_verification && !sign_up_phone_code
      getUser as unknown as GetUserUseCase,
      verifyEmail as unknown as VerifyUserEmailUseCase,
      revokeSessions as unknown as RevokeSessionsUseCase,
// turystack:end
// turystack:if contact_claim
      verifyContact as unknown as VerifyUserContactUseCase,
// turystack:end
      recordSignIn as unknown as ChangeUserLastSignInUseCase,
    ),
    user,
// turystack:if contact_claim
    verifyContact,
// turystack:end
// turystack:if email_verification && !sign_up_phone_code
    verifyEmail,
// turystack:end
  }
}

describe('SignInWithCodeOrchestrator', () => {
// turystack:if sign_in_password
  it('spends the sign-in code and signs its owner in, their password and sessions kept', async () => {
// turystack:else
  it('spends the sign-in code and signs its owner in', async () => {
// turystack:end
    const {
      consumeCode,
      recordSignIn,
// turystack:if email_verification && !sign_up_phone_code
      revokeSessions,
// turystack:end
      signInWithCode: orchestrator,
      user,
// turystack:if email_verification && !sign_up_phone_code
      verifyEmail,
// turystack:end
    } = signInWithCode()

    await expect(
      orchestrator.execute({
        code: '482913',
        ...mockUserIdentifier('ana@acme.test'),
      }),
    ).resolves.toBe(user)
    expect(consumeCode.execute).toHaveBeenCalledWith({
      code: '482913',
      purpose: 'sign_in',
      target: mockUserContact('ana@acme.test'),
    }, SYSTEM)
    expect(recordSignIn.execute).toHaveBeenCalledWith({
      user_id: user.user_id,
    }, SYSTEM)
// turystack:if email_verification && !sign_up_phone_code
    expect(verifyEmail.execute).not.toHaveBeenCalled()
    expect(revokeSessions.execute).not.toHaveBeenCalled()
// turystack:end
  })

// turystack:if email_verification && !sign_up_phone_code
  it('takes the account from whoever opened it on the first proof of the address: password dropped, sessions ended', async () => {
    const {
      revokeSessions,
      signInWithCode: orchestrator,
      user,
      verifyEmail,
    } = signInWithCode(null)

    await orchestrator.execute({
      code: '482913',
      ...mockUserIdentifier('ana@acme.test'),
    })

    expect(verifyEmail.execute).toHaveBeenCalledWith({
      drop_password: true,
      user_id: user.user_id,
    }, SYSTEM)
    expect(revokeSessions.execute).toHaveBeenCalledWith({
      reason: 'password_changed',
      user_id: user.user_id,
    }, SYSTEM)
  })

// turystack:end
// turystack:if email_verification && !sign_up_phone_code && phone_proof
  it('proves no address by a code that reached the number', async () => {
    const { signInWithCode: orchestrator, verifyEmail } = signInWithCode(null)

    await orchestrator.execute({
      code: '482913',
      identifier: '+5511998877665',
    })

    expect(verifyEmail.execute).not.toHaveBeenCalled()
  })

// turystack:end
// turystack:if contact_claim
  it('proves the contact the code reached', async () => {
    const { otp, signInWithCode: orchestrator, verifyContact } = signInWithCode()

    await orchestrator.execute({
      code: '482913',
      ...mockUserIdentifier('ana@acme.test'),
    })

    expect(verifyContact.execute).toHaveBeenCalledWith({
// turystack:if email_proof && phone_proof
      channel: mockUserContact('ana@acme.test').includes('@') ? 'email' : 'phone',
// turystack:end
      user_id: otp.user_id,
    }, SYSTEM)
  })

// turystack:end
  it('signs nobody in when the code is refused', async () => {
    const {
      consumeCode,
      recordSignIn,
      signInWithCode: orchestrator,
    } = signInWithCode()

    consumeCode.execute.mockRejectedValue(new iamExceptions.invalidCode())

    await expect(
      orchestrator.execute({
        code: '000000',
        ...mockUserIdentifier('ana@acme.test'),
      }),
    ).rejects.toThrow(iamExceptions.invalidCode)
    expect(recordSignIn.execute).not.toHaveBeenCalled()
  })
})
