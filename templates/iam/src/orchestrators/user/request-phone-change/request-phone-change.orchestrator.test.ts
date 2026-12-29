// turystack:file-if phone_proof
import { systemReader } from '@turystack/nestjs-context'
import { describe, expect, it, vi } from 'vitest'

import { iamExceptions } from '@/support/iam.exceptions.js'

import { mockUser } from '@/entities/user/index.js'
import { RequestPhoneChangeOrchestrator } from '@/orchestrators/user/request-phone-change/index.js'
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


function requestPhoneChange() {
  const user = mockUser({
    phone: '+5511998877665',
// turystack:if contact_claim
    phone_verified_at: new Date('2026-09-02T10:00:00.000Z'),
// turystack:end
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
    orchestrator: new RequestPhoneChangeOrchestrator(
      getUser as unknown as GetUserUseCase,
      requestCode as unknown as CreateOtpUseCase,
    ),
    requestCode,
    user,
  }
}

describe('RequestPhoneChangeOrchestrator', () => {
  it('sends a phone change code to the new number, in the person’s language', async () => {
    const { getUser, orchestrator, requestCode, user } = requestPhoneChange()

    await orchestrator.execute({
      phone: '+5511987654321',
      user_id: user.user_id,
    }, ownReader(user.user_id))

    expect(getUser.execute).toHaveBeenCalledWith({
      user_id: user.user_id,
    }, ownReader(user.user_id))
    expect(requestCode.execute).toHaveBeenCalledWith({
      locale: 'pt-br',
      purpose: 'phone_change',
      target: '+5511987654321',
      user_id: user.user_id,
    }, SYSTEM)
  })

  it('sends nothing for the number the person already holds', async () => {
    const { orchestrator, requestCode, user } = requestPhoneChange()

    await expect(
      orchestrator.execute({
        phone: '+5511998877665',
        user_id: user.user_id,
      }, ownReader(user.user_id)),
    ).rejects.toThrow(iamExceptions.phoneUnchanged)
    expect(requestCode.execute).not.toHaveBeenCalled()
  })
})
