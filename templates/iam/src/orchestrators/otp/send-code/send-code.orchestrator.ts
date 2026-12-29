// turystack:file-if code_request
import { Inject, Injectable } from '@nestjs/common'

import { systemReader } from '@turystack/nestjs-context'

// turystack:if account_code && email_proof && phone_proof
import { Otp, type OtpDispatch } from '@/entities/otp/index.js'
// turystack:else
import type { OtpDispatch } from '@/entities/otp/index.js'
// turystack:end
import { User } from '@/entities/user/index.js'
import type { SendCodeOrchestratorInput } from '@/orchestrators/otp/send-code/send-code.types.js'
import { CreateOtpUseCase } from '@/use-cases/otp/create-otp/index.js'
// turystack:if account_code
import { FindUserUseCase } from '@/use-cases/user/find-user/index.js'

// An address with no account is recorded and answered the same, and nothing is sent.
// turystack:else

// Whether an account holds the contact is said only to whoever proves it.
// turystack:end
@Injectable()
export class SendCodeOrchestrator {
  constructor(
// turystack:if account_code
    @Inject(FindUserUseCase)
    private readonly findUserUseCase: FindUserUseCase,
// turystack:end
    @Inject(CreateOtpUseCase)
    private readonly createOtpUseCase: CreateOtpUseCase,
  ) {}

  async execute(input: SendCodeOrchestratorInput): Promise<OtpDispatch> {
    // Nobody is signed in yet: the system reads, and the credential is what proves who asks.
    const reader = systemReader()

// turystack:if !account_code
    return this.createOtpUseCase.execute({
      locale: input.locale,
      purpose: input.purpose,
// turystack:if phone_proof
      target: User.normalizeIdentifier(input.identifier),
// turystack:else
      target: User.normalizeEmail(input.email),
// turystack:end
      user_id: null,
    }, { reader })
// turystack:else
// turystack:if phone_proof
    const target = User.normalizeIdentifier(input.identifier)
// turystack:end
// turystack:if sign_up_code && !phone_proof
    const target = User.normalizeEmail(input.email)
// turystack:end
// turystack:if sign_up_code

    // Whether an account holds the contact is said only to whoever proves it.
    if (input.purpose === 'sign_up') {
      return this.createOtpUseCase.execute({
        locale: input.locale,
        purpose: input.purpose,
        target,
        user_id: null,
      }, { reader })
    }

// turystack:end
// turystack:if email_proof && phone_proof
    // A contact the code does not go to is answered the same, and nothing is sent.
    const reachable = Otp.goesTo(input.purpose, target)
    const user = reachable
      ? await this.findUserUseCase.execute({
          identifier: target,
        }, { reader })
      : undefined
// turystack:end
// turystack:if phone_proof && !email_proof
    const user = await this.findUserUseCase.execute({
      identifier: target,
    }, { reader })
// turystack:end
// turystack:if !phone_proof
    const user = await this.findUserUseCase.execute({
      email: input.email,
    }, { reader })
// turystack:end

    return this.createOtpUseCase.execute({
      purpose: input.purpose,
// turystack:if phone_proof || sign_up_code
      target,
// turystack:else
      target: User.normalizeEmail(input.email),
// turystack:end
      ...(user
        ? {
            locale: user.locale,
            user_id: user.user_id,
          }
        : {
            user_id: null,
          }),
    }, { reader })
// turystack:end
  }
}
