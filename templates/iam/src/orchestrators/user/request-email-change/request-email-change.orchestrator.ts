// turystack:file-if email_proof
import { Inject, Injectable } from '@nestjs/common'

import { systemReader } from '@turystack/nestjs-context'

import type { OtpDispatch } from '@/entities/otp/index.js'
import { User } from '@/entities/user/index.js'
import type { RequestEmailChangeOrchestratorInput, RequestEmailChangeOrchestratorOptions } from '@/orchestrators/user/request-email-change/request-email-change.types.js'
import { CreateOtpUseCase } from '@/use-cases/otp/create-otp/index.js'
import { GetUserUseCase } from '@/use-cases/user/get-user/index.js'

// Whether another account holds the address is said only to whoever proves it, at the confirmation.
@Injectable()
export class RequestEmailChangeOrchestrator {
  constructor(
    @Inject(GetUserUseCase)
    private readonly getUserUseCase: GetUserUseCase,
    @Inject(CreateOtpUseCase)
    private readonly createOtpUseCase: CreateOtpUseCase,
  ) {}

  async execute(input: RequestEmailChangeOrchestratorInput, options: RequestEmailChangeOrchestratorOptions): Promise<OtpDispatch> {
    const user = await this.getUserUseCase.execute({
      user_id: input.user_id,
    }, { reader: options.reader })

    user.checkIfCanChangeEmailTo(input.email)

    // The limit protects the address, whoever asks: every code sent there counts, not only this person's.
    return this.createOtpUseCase.execute({
      locale: user.locale,
      purpose: 'email_change',
      target: User.normalizeEmail(input.email),
      user_id: user.user_id,
    }, { reader: systemReader() })
  }
}
