// turystack:file-if phone_proof
import type { PrefixedId } from '@turystack/fields'
import { describe, expect, it, vi } from 'vitest'
import { iamExceptions } from '@/support/iam.exceptions.js'
import { mockOtp } from '@/entities/otp/index.js'
import { mockUser } from '@/entities/user/index.js'
import { ConfirmPhoneChangeOrchestrator } from '@/orchestrators/user/confirm-phone-change/index.js'
import type { ConsumeOtpUseCase } from '@/use-cases/otp/consume-otp/index.js'
import type { ChangeUserPhoneUseCase } from '@/use-cases/user/change-user-phone/index.js'

function ownReader(userId: string) {
  return {
    reader: {
      kind: 'person' as const,
      user_id: userId,
    },
  }
}


const USER_ID: PrefixedId<'usr'> = 'usr_00UTbTGAj02vptbQdLyYx7M8'

function confirmPhoneChange(refused = false) {
  const userChanged = mockUser({
    phone: '+5511987654321',
  })
  const consumeCode = {
    execute: refused
      ? vi.fn().mockRejectedValue(new iamExceptions.verificationFailed())
      : vi.fn().mockResolvedValue(
          mockOtp({
            purpose: 'phone_change',
          }),
        ),
  }
  const changePhone = {
    execute: vi.fn().mockResolvedValue(userChanged),
  }

  return {
    changePhone,
    userChanged,
    consumeCode,
    orchestrator: new ConfirmPhoneChangeOrchestrator(
      consumeCode as unknown as ConsumeOtpUseCase,
      changePhone as unknown as ChangeUserPhoneUseCase,
    ),
  }
}

const input: Parameters<ConfirmPhoneChangeOrchestrator['execute']>[0] = {
  code: '482913',
  phone: '+5511987654321',
  user_id: USER_ID,
}

describe('ConfirmPhoneChangeOrchestrator', () => {
  it('spends the person’s own code sent to the new number, then holds it', async () => {
    const { changePhone, userChanged, consumeCode, orchestrator } =
      confirmPhoneChange()

    await expect(orchestrator.execute(input, ownReader(input.user_id))).resolves.toBe(userChanged)
    expect(consumeCode.execute).toHaveBeenCalledWith({
      code: '482913',
      purpose: 'phone_change',
      target: '+5511987654321',
      user_id: USER_ID,
    }, ownReader(USER_ID))
    expect(changePhone.execute).toHaveBeenCalledWith({
      phone: '+5511987654321',
      user_id: USER_ID,
    }, ownReader(USER_ID))
  })

  it('changes nothing when the code is refused', async () => {
    const { changePhone, orchestrator } = confirmPhoneChange(true)

    await expect(orchestrator.execute(input, ownReader(input.user_id))).rejects.toThrow(
      iamExceptions.verificationFailed,
    )
    expect(changePhone.execute).not.toHaveBeenCalled()
  })
})
