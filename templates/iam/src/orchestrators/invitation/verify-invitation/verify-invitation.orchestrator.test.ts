// turystack:file-if invite_link
import { systemReader } from '@turystack/nestjs-context'
import { describe, expect, it, vi } from 'vitest'

import { iamExceptions } from '@/support/iam.exceptions.js'

import { mockInvitation } from '@/entities/invitation/index.js'
import { VerifyInvitationOrchestrator } from '@/orchestrators/invitation/verify-invitation/index.js'
import type { GetAcceptableInvitationUseCase } from '@/use-cases/invitation/get-acceptable-invitation/index.js'
import type { VerifyInvitationUseCase } from '@/use-cases/invitation/verify-invitation/index.js'
import type { ConsumeOtpUseCase } from '@/use-cases/otp/consume-otp/index.js'

const SYSTEM = {
  reader: systemReader(),
}

function verifyInvitation() {
  const consumeOtp = {
    execute: vi.fn().mockResolvedValue(undefined),
  }
  const proveInvitation = {
    execute: vi.fn().mockResolvedValue({
      invitation_token: 'the-token.the-proof',
    }),
  }

  return {
    consumeOtp,
    proveInvitation,
    verifyInvitation: new VerifyInvitationOrchestrator(
      {
        execute: vi.fn().mockResolvedValue(mockInvitation()),
      } as unknown as GetAcceptableInvitationUseCase,
      consumeOtp as unknown as ConsumeOtpUseCase,
      proveInvitation as unknown as VerifyInvitationUseCase,
    ),
  }
}

describe('VerifyInvitationOrchestrator', () => {
  it('trades the code of the contact invited for the token that proves it', async () => {
    const verify = verifyInvitation()

    await expect(
      verify.verifyInvitation.execute({
        code: '482913',
        token: 'the-token',
      }),
    ).resolves.toEqual({
      invitation_token: 'the-token.the-proof',
    })
    expect(verify.consumeOtp.execute).toHaveBeenCalledWith({
      code: '482913',
      purpose: 'sign_up',
      target: '__INVITED_VALUE__',
    }, SYSTEM)
    expect(verify.proveInvitation.execute).toHaveBeenCalledWith({
      contact: '__INVITED_VALUE__',
      invitation_id: mockInvitation().invitation_id,
      token: 'the-token',
    }, SYSTEM)
  })

  it('proves nothing on a wrong code', async () => {
    const verify = verifyInvitation()

    verify.consumeOtp.execute.mockRejectedValue(new iamExceptions.verificationFailed())

    await expect(
      verify.verifyInvitation.execute({
        code: '000000',
        token: 'the-token',
      }),
    ).rejects.toThrow(iamExceptions.verificationFailed)
    expect(verify.proveInvitation.execute).not.toHaveBeenCalled()
  })
})
