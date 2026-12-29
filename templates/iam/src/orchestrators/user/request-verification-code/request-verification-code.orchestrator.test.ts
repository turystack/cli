// turystack:file-if email_verification
import { systemReader } from '@turystack/nestjs-context'
import { describe, expect, it, vi } from 'vitest'

import { iamExceptions } from '@/support/iam.exceptions.js'

import { mockUser } from '@/entities/user/index.js'
import { RequestVerificationCodeOrchestrator } from '@/orchestrators/user/request-verification-code/index.js'
import type { CreateOtpUseCase } from '@/use-cases/otp/create-otp/index.js'
import type { GetUserUseCase } from '@/use-cases/user/get-user/index.js'

const SYSTEM = {
  reader: systemReader(),
}

function ownReader(userId: string) {
  return {
    reader: {
      kind: 'person' as const,
      user_id: userId,
    },
  }
}


function requestVerificationCode() {
  const user = mockUser({
    locale: 'pt-br',
  })
  const getUser = {
    execute: vi.fn().mockResolvedValue(user),
  }
  const requestCode = {
    execute: vi.fn().mockResolvedValue(undefined),
  }

  return {
    getUser,
    requestCode,
    requestVerificationCode: new RequestVerificationCodeOrchestrator(
      getUser as unknown as GetUserUseCase,
      requestCode as unknown as CreateOtpUseCase,
    ),
    user,
  }
}

describe('RequestVerificationCodeOrchestrator', () => {
  it('sends a verification code to the person’s own address in their language', async () => {
    const {
      getUser,
      requestCode,
      requestVerificationCode: orchestrator,
      user,
    } = requestVerificationCode()

    await orchestrator.execute({
      channel: 'email',
      user_id: user.user_id,
    }, ownReader(user.user_id))

    expect(getUser.execute).toHaveBeenCalledWith({
      user_id: user.user_id,
    }, ownReader(user.user_id))
    expect(requestCode.execute).toHaveBeenCalledWith({
      locale: 'pt-br',
      purpose: 'email_verification',
      target: 'ana@acme.test',
      user_id: user.user_id,
    }, SYSTEM)
  })

  it('sends nothing for an id with no account', async () => {
    const {
      getUser,
      requestCode,
      requestVerificationCode: orchestrator,
    } = requestVerificationCode()

    getUser.execute.mockRejectedValue(
      new iamExceptions.userNotFound({
        user_id: 'usr_00UTbTGAj02vptbQdLyYx7QF',
      }),
    )

    await expect(
      orchestrator.execute({
        channel: 'email',
        user_id: 'usr_00UTbTGAj02vptbQdLyYx7QF',
      }, ownReader('usr_00UTbTGAj02vptbQdLyYx7QF')),
    ).rejects.toThrow(iamExceptions.userNotFound)
    expect(requestCode.execute).not.toHaveBeenCalled()
  })
})
