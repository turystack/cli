// turystack:file-if phone_proof
import { Inject, Injectable } from '@nestjs/common'

import { systemReader } from '@turystack/nestjs-context'

import type { OtpDispatch } from '@/entities/otp/index.js'
import type { RequestPhoneChangeOrchestratorInput, RequestPhoneChangeOrchestratorOptions } from '@/orchestrators/user/request-phone-change/request-phone-change.types.js'
import { CreateOtpUseCase } from '@/use-cases/otp/create-otp/index.js'
import { GetUserUseCase } from '@/use-cases/user/get-user/index.js'

// Whether another account holds the number is said only to whoever proves it, at the confirmation.
@Injectable()
export class RequestPhoneChangeOrchestrator {
  constructor(
    @Inject(GetUserUseCase)
    private readonly getUserUseCase: GetUserUseCase,
    @Inject(CreateOtpUseCase)
    private readonly createOtpUseCase: CreateOtpUseCase,
  ) {}

  async execute(input: RequestPhoneChangeOrchestratorInput, options: RequestPhoneChangeOrchestratorOptions): Promise<OtpDispatch> {
    const user = await this.getUserUseCase.execute({
      user_id: input.user_id,
    }, { reader: options.reader })

    user.checkIfCanChangePhoneTo(input.phone)

    // The limit protects the number, whoever asks: every code sent there counts, not only this person's.
    return this.createOtpUseCase.execute({
      locale: user.locale,
      purpose: 'phone_change',
      target: input.phone,
      user_id: user.user_id,
    }, { reader: systemReader() })
  }
}
