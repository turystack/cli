// turystack:file-if email_verification
import { describe, expect, it, vi } from 'vitest'

import { iamExceptions } from '@/support/iam.exceptions.js'

import { mockOtp } from '@/entities/otp/index.js'
import { mockUser } from '@/entities/user/index.js'
import { VerifyContactOrchestrator } from '@/orchestrators/user/verify-contact/index.js'
import type { ConsumeOtpUseCase } from '@/use-cases/otp/consume-otp/index.js'
import type { GetUserUseCase } from '@/use-cases/user/get-user/index.js'
import type { VerifyUserEmailUseCase } from '@/use-cases/user/verify-user-email/index.js'

function ownReader(userId: string) {
  return {
    reader: {
      kind: 'person' as const,
      user_id: userId,
    },
  }
}


function verifyContact() {
  const user = mockUser({
    email: 'ana@acme.test',
  })
  const verified = mockUser({
    email_verified_at: new Date('2026-09-07T09:45:00.000Z'),
  })
  const getUser = {
    execute: vi.fn().mockResolvedValue(user),
  }
  const consumeCode = {
    execute: vi.fn().mockResolvedValue(
      mockOtp({
        purpose: 'email_verification',
      }),
    ),
  }
  const verifyEmail = {
    execute: vi.fn().mockResolvedValue(verified),
  }

  return {
    consumeCode,
    getUser,
    user,
    verified,
    verifyContact: new VerifyContactOrchestrator(
      getUser as unknown as GetUserUseCase,
      consumeCode as unknown as ConsumeOtpUseCase,
      verifyEmail as unknown as VerifyUserEmailUseCase,
    ),
    verifyEmail,
  }
}

describe('VerifyContactOrchestrator', () => {
  it('spends the person’s own code sent to their address, and verifies it', async () => {
    const {
      consumeCode,
      getUser,
      user,
      verified,
      verifyContact: orchestrator,
      verifyEmail,
    } = verifyContact()

    await expect(
      orchestrator.execute({
        channel: 'email',
        code: '482913',
        user_id: user.user_id,
      }, ownReader(user.user_id)),
    ).resolves.toBe(verified)
    expect(getUser.execute).toHaveBeenCalledWith({
      user_id: user.user_id,
    }, ownReader(user.user_id))
    expect(consumeCode.execute).toHaveBeenCalledWith({
      code: '482913',
      purpose: 'email_verification',
      target: 'ana@acme.test',
      user_id: user.user_id,
    }, ownReader(user.user_id))
    expect(verifyEmail.execute).toHaveBeenCalledWith({
      user_id: user.user_id,
    }, ownReader(user.user_id))
  })

  it('verifies nothing when the code is refused', async () => {
    const {
      consumeCode,
      user,
      verifyContact: orchestrator,
      verifyEmail,
    } = verifyContact()

    consumeCode.execute.mockRejectedValue(
      new iamExceptions.verificationFailed(),
    )

    await expect(
      orchestrator.execute({
        channel: 'email',
        code: '000000',
        user_id: user.user_id,
      }, ownReader(user.user_id)),
    ).rejects.toThrow(iamExceptions.verificationFailed)
    expect(verifyEmail.execute).not.toHaveBeenCalled()
  })
})
