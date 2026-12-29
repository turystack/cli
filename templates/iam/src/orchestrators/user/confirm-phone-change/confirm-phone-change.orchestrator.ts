// turystack:file-if phone_proof
import { Inject, Injectable } from '@nestjs/common'

import { Transactional } from '@turystack/nestjs-database'

import type { User } from '@/entities/user/index.js'
import type { ConfirmPhoneChangeOrchestratorInput, ConfirmPhoneChangeOrchestratorOptions } from '@/orchestrators/user/confirm-phone-change/confirm-phone-change.types.js'
import { ConsumeOtpUseCase } from '@/use-cases/otp/consume-otp/index.js'
import { ChangeUserPhoneUseCase } from '@/use-cases/user/change-user-phone/index.js'

// The code proves the new number; the sessions and the linked providers stay, since neither hangs on the number.
@Injectable()
export class ConfirmPhoneChangeOrchestrator {
  constructor(
    @Inject(ConsumeOtpUseCase)
    private readonly consumeOtpUseCase: ConsumeOtpUseCase,
    @Inject(ChangeUserPhoneUseCase)
    private readonly changeUserPhoneUseCase: ChangeUserPhoneUseCase,
  ) {}

  @Transactional()
  async execute(input: ConfirmPhoneChangeOrchestratorInput, options: ConfirmPhoneChangeOrchestratorOptions): Promise<User> {
    await this.consumeOtpUseCase.execute({
      code: input.code,
      purpose: 'phone_change',
      target: input.phone,
      user_id: input.user_id,
    }, { reader: options.reader })

    return this.changeUserPhoneUseCase.execute({
      phone: input.phone,
      user_id: input.user_id,
    }, { reader: options.reader })
  }
}
