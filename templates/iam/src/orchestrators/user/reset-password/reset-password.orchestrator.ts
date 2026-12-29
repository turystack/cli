// turystack:file-if sign_in_password
import { Inject, Injectable } from '@nestjs/common'

import { systemReader } from '@turystack/nestjs-context'

import { Transactional } from '@turystack/nestjs-database'

// turystack:if email_verification && !sign_up_phone_code && phone_proof || contact_claim && email_proof && phone_proof
import { User } from '@/entities/user/index.js'
// turystack:else
import type { User } from '@/entities/user/index.js'
// turystack:end
import type { ResetPasswordOrchestratorInput } from '@/orchestrators/user/reset-password/reset-password.types.js'
import { ConsumeOtpUseCase } from '@/use-cases/otp/consume-otp/index.js'
import { RevokeSessionsUseCase } from '@/use-cases/session/revoke-sessions/index.js'
import { ResetUserPasswordUseCase } from '@/use-cases/user/reset-user-password/index.js'
// turystack:if contact_claim
import { VerifyUserContactUseCase } from '@/use-cases/user/verify-user-contact/index.js'
// turystack:end

@Injectable()
export class ResetPasswordOrchestrator {
  constructor(
    @Inject(ConsumeOtpUseCase)
    private readonly consumeOtpUseCase: ConsumeOtpUseCase,
    @Inject(ResetUserPasswordUseCase)
    private readonly resetUserPasswordUseCase: ResetUserPasswordUseCase,
    @Inject(RevokeSessionsUseCase)
    private readonly revokeSessionsUseCase: RevokeSessionsUseCase,
// turystack:if contact_claim
    @Inject(VerifyUserContactUseCase)
    private readonly verifyUserContactUseCase: VerifyUserContactUseCase,
// turystack:end
  ) {}

  @Transactional()
  async execute(input: ResetPasswordOrchestratorInput): Promise<Pick<User, 'password_changed_at' | 'user_id'>> {
    // Nobody is signed in yet: the system reads, and the credential is what proves who asks.
    const reader = systemReader()

    const otp = await this.consumeOtpUseCase.execute({
      code: input.code,
      purpose: 'password_reset',
// turystack:if phone_proof
      target: input.identifier,
// turystack:else
      target: input.email,
// turystack:end
    }, { reader })

// turystack:if contact_claim
    await this.verifyUserContactUseCase.execute({
// turystack:if email_proof && phone_proof
      channel: User.isEmail(input.identifier) ? 'email' : 'phone',
// turystack:end
      user_id: otp.user_id,
    }, { reader })

// turystack:end
    const user = await this.resetUserPasswordUseCase.execute({
      password: input.password,
// turystack:if email_verification && !sign_up_phone_code && phone_proof
      proves_email: User.isEmail(input.identifier),
// turystack:end
      user_id: otp.user_id,
    }, { reader })
    await this.revokeSessionsUseCase.execute({
      reason: 'password_changed',
      user_id: otp.user_id,
    }, { reader })

    return {
      password_changed_at: user.password_changed_at,
      user_id: user.user_id,
    }
  }
}
