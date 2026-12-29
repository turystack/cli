// turystack:file-if email_verification
import { Inject, Injectable } from '@nestjs/common'

import { systemReader } from '@turystack/nestjs-context'

import type { OtpDispatch } from '@/entities/otp/index.js'
import type { RequestVerificationCodeOrchestratorInput, RequestVerificationCodeOrchestratorOptions } from '@/orchestrators/user/request-verification-code/request-verification-code.types.js'
import { CreateOtpUseCase } from '@/use-cases/otp/create-otp/index.js'
import { GetUserUseCase } from '@/use-cases/user/get-user/index.js'

@Injectable()
export class RequestVerificationCodeOrchestrator {
  constructor(
    @Inject(GetUserUseCase)
    private readonly getUserUseCase: GetUserUseCase,
    @Inject(CreateOtpUseCase)
    private readonly createOtpUseCase: CreateOtpUseCase,
  ) {}

  async execute(input: RequestVerificationCodeOrchestratorInput, options: RequestVerificationCodeOrchestratorOptions): Promise<OtpDispatch> {
    const user = await this.getUserUseCase.execute({
      user_id: input.user_id,
    }, { reader: options.reader })

    // The limit protects the address, whoever asks: every code sent there counts, not only this person's.
    return this.createOtpUseCase.execute({
      locale: user.locale,
      purpose: 'email_verification',
      target: user.email,
      user_id: user.user_id,
    }, { reader: systemReader() })
  }
}
