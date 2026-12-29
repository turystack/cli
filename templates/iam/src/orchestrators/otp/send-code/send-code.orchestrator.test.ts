// turystack:file-if code_request
import { systemReader } from '@turystack/nestjs-context'
import { describe, expect, it, vi } from 'vitest'

// turystack:if account_code
import { mockUser, type User } from '@/entities/user/index.js'
// turystack:end
import { SendCodeOrchestrator } from '@/orchestrators/otp/send-code/index.js'
import type { CreateOtpUseCase } from '@/use-cases/otp/create-otp/index.js'
// turystack:if account_code
import type { FindUserUseCase } from '@/use-cases/user/find-user/index.js'
// turystack:end

const SYSTEM = {
  reader: systemReader(),
}


const DISPATCH = {
  channel: 'email',
  destination: 'a•••@acme.test',
  expires_at: new Date('2026-09-07T09:51:00.000Z'),
  resend_available_at: new Date('2026-09-07T09:42:00.000Z'),
}

// turystack:if account_code
function sendCode(user: User | undefined) {
  const findUser = {
    execute: vi.fn().mockResolvedValue(user),
  }
  const requestCode = {
    execute: vi.fn().mockResolvedValue(DISPATCH),
  }

  return {
    findUser,
    requestCode,
    sendCode: new SendCodeOrchestrator(
      findUser as unknown as FindUserUseCase,
      requestCode as unknown as CreateOtpUseCase,
    ),
  }
}

// turystack:else
function sendCode() {
  const requestCode = {
    execute: vi.fn().mockResolvedValue(DISPATCH),
  }

  return {
    requestCode,
    sendCode: new SendCodeOrchestrator(
      requestCode as unknown as CreateOtpUseCase,
    ),
  }
}

// turystack:end
describe('SendCodeOrchestrator', () => {
// turystack:if account_code
  it.each([
// turystack:if sign_in_password && !phone_proof || recovery_phone || sign_in_password && !recovery_phone && !sign_in_phone_code
    'password_reset',
// turystack:end
// turystack:if sign_in_code && !phone_proof || sign_in_phone_code || sign_in_email_code && !recovery_phone && !sign_in_phone_code
    'sign_in',
// turystack:end
  ] as const)('sends a %s code to the account’s own contact in its language', async (purpose) => {
    const ana = mockUser({
      locale: 'pt-br',
    })
    const { findUser, requestCode, sendCode: orchestrator } = sendCode(ana)

// turystack:if phone_proof
// turystack:if recovery_phone || sign_in_phone_code
    await orchestrator.execute({
      identifier: '+5511998877665',
      purpose,
    })

    expect(findUser.execute).toHaveBeenCalledWith({
      identifier: '+5511998877665',
    }, SYSTEM)
// turystack:else
    await orchestrator.execute({
      identifier: 'ANA@acme.test',
      purpose,
    })

    expect(findUser.execute).toHaveBeenCalledWith({
      identifier: 'ana@acme.test',
    }, SYSTEM)
// turystack:end
// turystack:else
    await orchestrator.execute({
      email: 'ANA@acme.test',
      purpose,
    })

    expect(findUser.execute).toHaveBeenCalledWith({
      email: 'ANA@acme.test',
    }, SYSTEM)
// turystack:end
    expect(requestCode.execute).toHaveBeenCalledWith({
      locale: 'pt-br',
      purpose,
// turystack:if recovery_phone || sign_in_phone_code
      target: '+5511998877665',
// turystack:else
      target: 'ana@acme.test',
// turystack:end
      user_id: ana.user_id,
    }, SYSTEM)
  })

  it('answers a contact with no account the same, recorded with no owner', async () => {
    const { requestCode, sendCode: orchestrator } = sendCode(undefined)

    await expect(
      orchestrator.execute({
// turystack:if phone_proof
        identifier: ' +5511900000000 ',
// turystack:else
        email: 'Nobody@acme.test',
// turystack:end
        purpose: '__CODE_PURPOSE__',
      }),
    ).resolves.toEqual(DISPATCH)
    expect(requestCode.execute).toHaveBeenCalledWith({
      purpose: '__CODE_PURPOSE__',
// turystack:if phone_proof
      target: '+5511900000000',
// turystack:else
      target: 'nobody@acme.test',
// turystack:end
      user_id: null,
    }, SYSTEM)
  })
// turystack:end
// turystack:if sign_in_password && email_proof && phone_proof && !recovery_phone

  it('answers a reset asked at a number, which recovers no password, the same, and names nobody', async () => {
    const { findUser, requestCode, sendCode: orchestrator } = sendCode(mockUser())

    await expect(
      orchestrator.execute({
        identifier: '+5511998877665',
        purpose: 'password_reset',
      }),
    ).resolves.toEqual(DISPATCH)
    expect(findUser.execute).not.toHaveBeenCalled()
    expect(requestCode.execute).toHaveBeenCalledWith({
      purpose: 'password_reset',
      target: '+5511998877665',
      user_id: null,
    }, SYSTEM)
  })
// turystack:end
// turystack:if sign_in_password && email_proof && phone_proof && !recovery_email

  it('answers a reset asked at an address, which recovers no password, the same, and names nobody', async () => {
    const { findUser, requestCode, sendCode: orchestrator } = sendCode(mockUser())

    await expect(
      orchestrator.execute({
        identifier: 'ana@acme.test',
        purpose: 'password_reset',
      }),
    ).resolves.toEqual(DISPATCH)
    expect(findUser.execute).not.toHaveBeenCalled()
    expect(requestCode.execute).toHaveBeenCalledWith({
      purpose: 'password_reset',
      target: 'ana@acme.test',
      user_id: null,
    }, SYSTEM)
  })
// turystack:end
// turystack:if sign_up_code

  it('sends a sign-up code without saying whether an account holds the contact', async () => {
// turystack:if account_code
    const { findUser, requestCode, sendCode: orchestrator } = sendCode(mockUser())
// turystack:else
    const { requestCode, sendCode: orchestrator } = sendCode()
// turystack:end

    await orchestrator.execute({
// turystack:if phone_proof
      identifier: '+5511998877665',
// turystack:else
      email: 'ANA@acme.test',
// turystack:end
      locale: 'pt-br',
      purpose: 'sign_up',
    })

// turystack:if account_code
    expect(findUser.execute).not.toHaveBeenCalled()
// turystack:end
    expect(requestCode.execute).toHaveBeenCalledWith({
      locale: 'pt-br',
      purpose: 'sign_up',
// turystack:if phone_proof
      target: '+5511998877665',
// turystack:else
      target: 'ana@acme.test',
// turystack:end
      user_id: null,
    }, SYSTEM)
  })
// turystack:end
})
