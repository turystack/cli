// turystack:file-if email_proof
import { systemReader } from '@turystack/nestjs-context'
import { describe, expect, it, vi } from 'vitest'

import { iamExceptions } from '@/support/iam.exceptions.js'

import { mockUser } from '@/entities/user/index.js'
import { RequestEmailChangeOrchestrator } from '@/orchestrators/user/request-email-change/index.js'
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


function requestEmailChange() {
  const user = mockUser({
    email: 'ana@acme.test',
// turystack:if contact_claim
    email_verified_at: new Date('2026-09-02T10:00:00.000Z'),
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
    orchestrator: new RequestEmailChangeOrchestrator(
      getUser as unknown as GetUserUseCase,
      requestCode as unknown as CreateOtpUseCase,
    ),
    requestCode,
    user,
  }
}

describe('RequestEmailChangeOrchestrator', () => {
  it('sends an e-mail change code to the new address, normalized, in the person’s language', async () => {
    const { getUser, orchestrator, requestCode, user } = requestEmailChange()

    await orchestrator.execute({
      email: ' Ana.Nova@ACME.test',
      user_id: user.user_id,
    }, ownReader(user.user_id))

    expect(getUser.execute).toHaveBeenCalledWith({
      user_id: user.user_id,
    }, ownReader(user.user_id))
    expect(requestCode.execute).toHaveBeenCalledWith({
      locale: 'pt-br',
      purpose: 'email_change',
      target: 'ana.nova@acme.test',
      user_id: user.user_id,
    }, SYSTEM)
  })

  it('sends nothing for the address the person already holds', async () => {
    const { orchestrator, requestCode, user } = requestEmailChange()

    await expect(
      orchestrator.execute({
        email: 'ANA@acme.test',
        user_id: user.user_id,
      }, ownReader(user.user_id)),
    ).rejects.toThrow(iamExceptions.emailUnchanged)
    expect(requestCode.execute).not.toHaveBeenCalled()
  })
})
