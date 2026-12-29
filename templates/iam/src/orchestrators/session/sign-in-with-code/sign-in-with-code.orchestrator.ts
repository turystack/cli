// turystack:file-if sign_in_code
import { Inject, Injectable } from '@nestjs/common'

import { systemReader } from '@turystack/nestjs-context'

import { Transactional } from '@turystack/nestjs-database'

// turystack:if email_verification && !sign_up_phone_code && phone_proof || contact_claim && email_proof && phone_proof
import { User } from '@/entities/user/index.js'
// turystack:else
import type { User } from '@/entities/user/index.js'
// turystack:end
import type { SignInWithCodeOrchestratorInput } from '@/orchestrators/session/sign-in-with-code/sign-in-with-code.types.js'
import { ConsumeOtpUseCase } from '@/use-cases/otp/consume-otp/index.js'
// turystack:if email_verification && !sign_up_phone_code
import { RevokeSessionsUseCase } from '@/use-cases/session/revoke-sessions/index.js'
// turystack:end
import { ChangeUserLastSignInUseCase } from '@/use-cases/user/change-user-last-sign-in/index.js'
// turystack:if email_verification && !sign_up_phone_code
import { GetUserUseCase } from '@/use-cases/user/get-user/index.js'
import { VerifyUserEmailUseCase } from '@/use-cases/user/verify-user-email/index.js'
// turystack:end
// turystack:if contact_claim
import { VerifyUserContactUseCase } from '@/use-cases/user/verify-user-contact/index.js'
// turystack:end

@Injectable()
export class SignInWithCodeOrchestrator {
  constructor(
    @Inject(ConsumeOtpUseCase)
    private readonly consumeOtpUseCase: ConsumeOtpUseCase,
// turystack:if email_verification && !sign_up_phone_code
    @Inject(GetUserUseCase)
    private readonly getUserUseCase: GetUserUseCase,
    @Inject(VerifyUserEmailUseCase)
    private readonly verifyUserEmailUseCase: VerifyUserEmailUseCase,
    @Inject(RevokeSessionsUseCase)
    private readonly revokeSessionsUseCase: RevokeSessionsUseCase,
// turystack:end
// turystack:if contact_claim
    @Inject(VerifyUserContactUseCase)
    private readonly verifyUserContactUseCase: VerifyUserContactUseCase,
// turystack:end
    @Inject(ChangeUserLastSignInUseCase)
    private readonly changeUserLastSignInUseCase: ChangeUserLastSignInUseCase,
  ) {}

  @Transactional()
  async execute(input: SignInWithCodeOrchestratorInput): Promise<User> {
    // Nobody is signed in yet: the system reads, and the credential is what proves who asks.
    const reader = systemReader()

    const otp = await this.consumeOtpUseCase.execute({
      code: input.code,
      purpose: 'sign_in',
// turystack:if phone_proof
      target: input.identifier,
// turystack:else
      target: input.email,
// turystack:end
    }, { reader })

// turystack:if email_verification && !sign_up_phone_code
    const user = await this.getUserUseCase.execute({
      user_id: otp.user_id,
    }, { reader })
// turystack:if phone_proof
    const provesEmail = User.isEmail(input.identifier)
    const userEmailVerified = user.isEmailVerified()
    const firstProof = provesEmail && !userEmailVerified
// turystack:else
    const firstProof = !user.isEmailVerified()
// turystack:end

    // Whoever opened the account never proved the address: their password and sessions end here.
    if (firstProof) {
      await this.verifyUserEmailUseCase.execute({
        drop_password: true,
        user_id: user.user_id,
      }, { reader })
      await this.revokeSessionsUseCase.execute({
        reason: 'password_changed',
        user_id: user.user_id,
      }, { reader })
    }

// turystack:end
// turystack:if contact_claim
    await this.verifyUserContactUseCase.execute({
// turystack:if email_proof && phone_proof
      channel: User.isEmail(input.identifier) ? 'email' : 'phone',
// turystack:end
      user_id: otp.user_id,
    }, { reader })

// turystack:end
    return this.changeUserLastSignInUseCase.execute({
// turystack:if email_verification && !sign_up_phone_code
      user_id: user.user_id,
// turystack:else
      user_id: otp.user_id,
// turystack:end
    }, { reader })
  }
}
