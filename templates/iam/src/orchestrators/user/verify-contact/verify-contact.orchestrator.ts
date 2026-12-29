// turystack:file-if email_verification
import { Inject, Injectable } from '@nestjs/common'

import { Transactional } from '@turystack/nestjs-database'

import type { User } from '@/entities/user/index.js'
import type { VerifyContactOrchestratorInput, VerifyContactOrchestratorOptions } from '@/orchestrators/user/verify-contact/verify-contact.types.js'
import { ConsumeOtpUseCase } from '@/use-cases/otp/consume-otp/index.js'
import { GetUserUseCase } from '@/use-cases/user/get-user/index.js'
import { VerifyUserEmailUseCase } from '@/use-cases/user/verify-user-email/index.js'

// turystack:if !phone_proof
// E-mail only: a phone is verified once an SMS channel exists.
// turystack:end
@Injectable()
export class VerifyContactOrchestrator {
  constructor(
    @Inject(GetUserUseCase)
    private readonly getUserUseCase: GetUserUseCase,
    @Inject(ConsumeOtpUseCase)
    private readonly consumeOtpUseCase: ConsumeOtpUseCase,
    @Inject(VerifyUserEmailUseCase)
    private readonly verifyUserEmailUseCase: VerifyUserEmailUseCase,
  ) {}

  @Transactional()
  async execute(input: VerifyContactOrchestratorInput, options: VerifyContactOrchestratorOptions): Promise<User> {
    const user = await this.getUserUseCase.execute({
      user_id: input.user_id,
    }, { reader: options.reader })

    await this.consumeOtpUseCase.execute({
      code: input.code,
      purpose: 'email_verification',
      target: user.email,
      user_id: user.user_id,
    }, { reader: options.reader })

    return this.verifyUserEmailUseCase.execute({
      user_id: user.user_id,
    }, { reader: options.reader })
  }
}
