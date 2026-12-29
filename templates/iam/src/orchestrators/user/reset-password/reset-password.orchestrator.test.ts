// turystack:file-if sign_in_password
import { systemReader } from '@turystack/nestjs-context'
import { describe, expect, it, vi } from 'vitest'

import { iamExceptions } from '@/support/iam.exceptions.js'

import { mockOtp } from '@/entities/otp/index.js'
import { mockUser, mockUserContact, mockUserIdentifier } from '@/entities/user/index.js'
import { ResetPasswordOrchestrator } from '@/orchestrators/user/reset-password/index.js'
import type { ConsumeOtpUseCase } from '@/use-cases/otp/consume-otp/index.js'
import type { RevokeSessionsUseCase } from '@/use-cases/session/revoke-sessions/index.js'
import type { ResetUserPasswordUseCase } from '@/use-cases/user/reset-user-password/index.js'
// turystack:if contact_claim
import type { VerifyUserContactUseCase } from '@/use-cases/user/verify-user-contact/index.js'
// turystack:end

const SYSTEM = {
  reader: systemReader(),
}


const input: Parameters<ResetPasswordOrchestrator['execute']>[0] = {
  code: '482913',
  ...mockUserIdentifier('ana@acme.test'),
  password: 'N3wSecret!45',
}

function resetPassword() {
  const otp = mockOtp({
    purpose: 'password_reset',
  })
  const consumeCode = {
    execute: vi.fn().mockResolvedValue(otp),
  }
  const replacePassword = {
    execute: vi.fn().mockResolvedValue(mockUser()),
  }
  const revokeSessions = {
    execute: vi.fn().mockResolvedValue({
      revoked: 2,
    }),
  }
// turystack:if contact_claim
  const verifyContact = {
    execute: vi.fn().mockResolvedValue(mockUser()),
  }
// turystack:end

  return {
    consumeCode,
    otp,
    replacePassword,
    resetPassword: new ResetPasswordOrchestrator(
      consumeCode as unknown as ConsumeOtpUseCase,
      replacePassword as unknown as ResetUserPasswordUseCase,
      revokeSessions as unknown as RevokeSessionsUseCase,
// turystack:if contact_claim
      verifyContact as unknown as VerifyUserContactUseCase,
// turystack:end
    ),
    revokeSessions,
// turystack:if contact_claim
    verifyContact,
// turystack:end
  }
}

describe('ResetPasswordOrchestrator', () => {
  it('spends the reset code, replaces the password of its owner and signs every session out', async () => {
    const {
      consumeCode,
      otp,
      replacePassword,
      resetPassword: orchestrator,
      revokeSessions,
    } = resetPassword()

    await expect(orchestrator.execute(input)).resolves.toEqual({
      password_changed_at: mockUser().password_changed_at,
      user_id: otp.user_id,
    })
    expect(consumeCode.execute).toHaveBeenCalledWith({
      code: '482913',
      purpose: 'password_reset',
      target: mockUserContact('ana@acme.test'),
    }, SYSTEM)
    expect(replacePassword.execute).toHaveBeenCalledWith({
      password: 'N3wSecret!45',
// turystack:if email_verification && !sign_up_phone_code && phone_proof
      proves_email: true,
// turystack:end
      user_id: otp.user_id,
    }, SYSTEM)
    expect(revokeSessions.execute).toHaveBeenCalledWith({
      reason: 'password_changed',
      user_id: otp.user_id,
    }, SYSTEM)
  })

// turystack:if contact_claim
  it('proves the contact the code reached', async () => {
    const { otp, resetPassword: orchestrator, verifyContact } = resetPassword()

    await orchestrator.execute(input)

    expect(verifyContact.execute).toHaveBeenCalledWith({
// turystack:if email_proof && phone_proof
      channel: mockUserContact('ana@acme.test').includes('@') ? 'email' : 'phone',
// turystack:end
      user_id: otp.user_id,
    }, SYSTEM)
  })

// turystack:end
  it('changes nothing when the code is refused', async () => {
    const {
      consumeCode,
      replacePassword,
      resetPassword: orchestrator,
      revokeSessions,
    } = resetPassword()

    consumeCode.execute.mockRejectedValue(new iamExceptions.invalidCode())

    await expect(orchestrator.execute(input)).rejects.toThrow(
      iamExceptions.invalidCode,
    )
    expect(replacePassword.execute).not.toHaveBeenCalled()
    expect(revokeSessions.execute).not.toHaveBeenCalled()
  })
})
