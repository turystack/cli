// turystack:file-if email_proof
import { Inject, Injectable } from '@nestjs/common'

import { Transactional } from '@turystack/nestjs-database'

import type { User } from '@/entities/user/index.js'
import type { ConfirmEmailChangeOrchestratorInput, ConfirmEmailChangeOrchestratorOptions } from '@/orchestrators/user/confirm-email-change/confirm-email-change.types.js'
import { ConsumeOtpUseCase } from '@/use-cases/otp/consume-otp/index.js'
import { ChangeUserEmailUseCase } from '@/use-cases/user/change-user-email/index.js'

// The code proves the new address; the sessions and the linked providers stay, since neither hangs on the address.
@Injectable()
export class ConfirmEmailChangeOrchestrator {
  constructor(
    @Inject(ConsumeOtpUseCase)
    private readonly consumeOtpUseCase: ConsumeOtpUseCase,
    @Inject(ChangeUserEmailUseCase)
    private readonly changeUserEmailUseCase: ChangeUserEmailUseCase,
  ) {}

  @Transactional()
  async execute(input: ConfirmEmailChangeOrchestratorInput, options: ConfirmEmailChangeOrchestratorOptions): Promise<User> {
    await this.consumeOtpUseCase.execute({
      code: input.code,
      purpose: 'email_change',
      target: input.email,
      user_id: input.user_id,
    }, { reader: options.reader })

    return this.changeUserEmailUseCase.execute({
      email: input.email,
      user_id: input.user_id,
    }, { reader: options.reader })
  }
}
