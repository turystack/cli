// turystack:file-if invite_link
import { systemReader } from '@turystack/nestjs-context'
import { describe, expect, it, vi } from 'vitest'

import { mockInvitation } from '@/entities/invitation/index.js'
import { SendInvitationCodeOrchestrator } from '@/orchestrators/invitation/send-invitation-code/index.js'
import type { GetAcceptableInvitationUseCase } from '@/use-cases/invitation/get-acceptable-invitation/index.js'
import type { CreateOtpUseCase } from '@/use-cases/otp/create-otp/index.js'

const SYSTEM = {
  reader: systemReader(),
}

describe('SendInvitationCodeOrchestrator', () => {
  it('sends the code to the contact invited, whoever holds the link', async () => {
    const dispatch = {
      destination: 'masked',
    }
    const getAcceptableInvitation = {
      execute: vi.fn().mockResolvedValue(mockInvitation()),
    }
    const createOtp = {
      execute: vi.fn().mockResolvedValue(dispatch),
    }
    const sendInvitationCode = new SendInvitationCodeOrchestrator(
      getAcceptableInvitation as unknown as GetAcceptableInvitationUseCase,
      createOtp as unknown as CreateOtpUseCase,
    )

    await expect(
      sendInvitationCode.execute({
        locale: 'pt-br',
        token: 'the-token',
      }),
    ).resolves.toBe(dispatch)
    expect(getAcceptableInvitation.execute).toHaveBeenCalledWith({
      token: 'the-token',
    }, SYSTEM)
    expect(createOtp.execute).toHaveBeenCalledWith({
      locale: 'pt-br',
      purpose: 'sign_up',
      target: '__INVITED_VALUE__',
      user_id: null,
    }, SYSTEM)
  })

  it('sends nothing for a link nobody can accept', async () => {
    const refusal = new Error('not acceptable')
    const createOtp = {
      execute: vi.fn(),
    }
    const sendInvitationCode = new SendInvitationCodeOrchestrator(
      {
        execute: vi.fn().mockRejectedValue(refusal),
      } as unknown as GetAcceptableInvitationUseCase,
      createOtp as unknown as CreateOtpUseCase,
    )

    await expect(
      sendInvitationCode.execute({
        locale: 'pt-br',
        token: 'the-token',
      }),
    ).rejects.toBe(refusal)
    expect(createOtp.execute).not.toHaveBeenCalled()
  })
})
