// turystack:file-if sign_up_form
import { Inject, Injectable } from '@nestjs/common'

import { systemReader } from '@turystack/nestjs-context'

import { Transactional } from '@turystack/nestjs-database'

import { CUSTOMER_ROLE_KEY } from '@/entities/role/index.js'
import type { User } from '@/entities/user/index.js'
import type { SignUpOrchestratorInput } from '@/orchestrators/user/sign-up/sign-up.types.js'
// turystack:if sign_up_email_code || sign_up_phone_code
import { ConsumeOtpUseCase } from '@/use-cases/otp/consume-otp/index.js'
// turystack:end
import { GetShippedRoleUseCase } from '@/use-cases/role/get-shipped-role/index.js'
import { VerifySignUpClientUseCase } from '@/use-cases/session/verify-sign-up-client/index.js'
import { CreateUserRoleUseCase } from '@/use-cases/user-role/create-user-role/index.js'
import { CreateUserUseCase } from '@/use-cases/user/create-user/index.js'

@Injectable()
export class SignUpOrchestrator {
  constructor(
    @Inject(VerifySignUpClientUseCase)
    private readonly verifySignUpClientUseCase: VerifySignUpClientUseCase,
// turystack:if sign_up_email_code || sign_up_phone_code
    @Inject(ConsumeOtpUseCase)
    private readonly consumeOtpUseCase: ConsumeOtpUseCase,
// turystack:end
    @Inject(CreateUserUseCase)
    private readonly createUserUseCase: CreateUserUseCase,
    @Inject(GetShippedRoleUseCase)
    private readonly getShippedRoleUseCase: GetShippedRoleUseCase,
    @Inject(CreateUserRoleUseCase)
    private readonly createUserRoleUseCase: CreateUserRoleUseCase,
  ) {}

  @Transactional()
  async execute(input: SignUpOrchestratorInput): Promise<User> {
    // Nobody is signed in yet: the system reads, and the credential is what proves who asks.
    const reader = systemReader()

    await this.verifySignUpClientUseCase.execute({
      transaction_id: input.transaction_id,
    })

// turystack:if sign_up_email_code
    await this.consumeOtpUseCase.execute({
      code: input.email_code,
      purpose: 'sign_up',
      target: input.email,
    }, { reader })
// turystack:end
// turystack:if sign_up_phone_code
    await this.consumeOtpUseCase.execute({
      code: input.phone_code,
      purpose: 'sign_up',
      target: input.phone,
    }, { reader })
// turystack:end
// turystack:if sign_up_email_code || sign_up_phone_code

// turystack:end
    const userCreated = await this.createUserUseCase.execute({
// turystack:if email_required
      email: input.email,
// turystack:end
// turystack:if sign_up_email_code
      email_verified: true,
// turystack:end
      locale: input.locale,
      name: input.name,
// turystack:if sign_in_password
      password: input.password,
// turystack:end
// turystack:if phone_required
      phone: input.phone,
// turystack:end
      time_zone: input.time_zone,
    }, { reader })
    const role = await this.getShippedRoleUseCase.execute({
      key: CUSTOMER_ROLE_KEY,
    }, { reader })

    await this.createUserRoleUseCase.execute({
      role,
      user_id: userCreated.user_id,
    }, { reader })

    return userCreated
  }
}
