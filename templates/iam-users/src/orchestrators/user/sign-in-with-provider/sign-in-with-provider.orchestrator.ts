// turystack:file-if sign_in_social
import { Inject, Injectable } from '@nestjs/common'

import { systemReader } from '@turystack/nestjs-context'

import { Transactional } from '@turystack/nestjs-database'
// turystack:if open_sign_up
import { omit } from '@turystack/utils'
// turystack:end

// turystack:if open_sign_up
import { CUSTOMER_ROLE_KEY } from '@/entities/role/index.js'
// turystack:end
// turystack:if phone_required || !open_sign_up
import { iamExceptions } from '@/support/iam.exceptions.js'
// turystack:end
import type { User } from '@/entities/user/index.js'
import type { SignInWithProviderOrchestratorInput } from '@/orchestrators/user/sign-in-with-provider/sign-in-with-provider.types.js'
// turystack:if open_sign_up && sign_up_phone_code
import { ConsumeOtpUseCase } from '@/use-cases/otp/consume-otp/index.js'
// turystack:end
// turystack:if open_sign_up
import { GetShippedRoleUseCase } from '@/use-cases/role/get-shipped-role/index.js'
// turystack:end
// turystack:if email_verification && !sign_up_phone_code
import { RevokeSessionsUseCase } from '@/use-cases/session/revoke-sessions/index.js'
// turystack:end
// turystack:if open_sign_up
import { VerifySignUpClientUseCase } from '@/use-cases/session/verify-sign-up-client/index.js'
// turystack:end
// turystack:if email_proof
import { CreateUserSocialIdentityUseCase } from '@/use-cases/user-social-identity/create-user-social-identity/index.js'
// turystack:end
// turystack:if open_sign_up
import { CreateUserRoleUseCase } from '@/use-cases/user-role/create-user-role/index.js'
import { CreateUserUseCase } from '@/use-cases/user/create-user/index.js'
// turystack:end
import { FindSocialUserUseCase } from '@/use-cases/user/find-social-user/index.js'
// turystack:if contact_claim && email_proof
import { VerifyUserContactUseCase } from '@/use-cases/user/verify-user-contact/index.js'
// turystack:end
// turystack:if email_verification && !sign_up_phone_code
import { VerifyUserEmailUseCase } from '@/use-cases/user/verify-user-email/index.js'
// turystack:end

@Injectable()
export class SignInWithProviderOrchestrator {
  constructor(
    @Inject(FindSocialUserUseCase)
    private readonly findSocialUserUseCase: FindSocialUserUseCase,
// turystack:if email_proof
    @Inject(CreateUserSocialIdentityUseCase)
    private readonly createUserSocialIdentityUseCase: CreateUserSocialIdentityUseCase,
// turystack:end
// turystack:if contact_claim && email_proof
    @Inject(VerifyUserContactUseCase)
    private readonly verifyUserContactUseCase: VerifyUserContactUseCase,
// turystack:end
// turystack:if email_verification && !sign_up_phone_code
    @Inject(VerifyUserEmailUseCase)
    private readonly verifyUserEmailUseCase: VerifyUserEmailUseCase,
    @Inject(RevokeSessionsUseCase)
    private readonly revokeSessionsUseCase: RevokeSessionsUseCase,
// turystack:end
// turystack:if open_sign_up
// turystack:if sign_up_phone_code
    @Inject(ConsumeOtpUseCase)
    private readonly consumeOtpUseCase: ConsumeOtpUseCase,
// turystack:end
    @Inject(VerifySignUpClientUseCase)
    private readonly verifySignUpClientUseCase: VerifySignUpClientUseCase,
    @Inject(CreateUserUseCase)
    private readonly createUserUseCase: CreateUserUseCase,
    @Inject(GetShippedRoleUseCase)
    private readonly getShippedRoleUseCase: GetShippedRoleUseCase,
    @Inject(CreateUserRoleUseCase)
    private readonly createUserRoleUseCase: CreateUserRoleUseCase,
// turystack:end
  ) {}

  @Transactional()
// turystack:if open_sign_up
  async execute(input: SignInWithProviderOrchestratorInput): Promise<User> {
// turystack:else
  async execute(profile: SignInWithProviderOrchestratorInput): Promise<User> {
// turystack:end
    // Nobody is signed in yet: the system reads, and the credential is what proves who asks.
    const reader = systemReader()

// turystack:if open_sign_up
// turystack:if phone_required && sign_up_phone_code
    const { phone } = input
    const phoneCode = input.phone_code
    const profile = omit(input, ['locale', 'phone', 'phone_code', 'time_zone', 'transaction_id'])
// turystack:end
// turystack:if phone_required && !sign_up_phone_code
    const { phone } = input
    const profile = omit(input, ['locale', 'phone', 'time_zone', 'transaction_id'])
// turystack:end
// turystack:if !phone_required
    const profile = omit(input, ['locale', 'time_zone', 'transaction_id'])
// turystack:end
// turystack:end
    const found = await this.findSocialUserUseCase.execute(profile, { reader })

// turystack:if email_proof
    if (found?.linkNeeded) {
      await this.createUserSocialIdentityUseCase.execute({
        profile,
        user_id: found.user.user_id,
      }, { reader })
// turystack:if contact_claim

      // The provider vouches for the address the team typed.
      return this.verifyUserContactUseCase.execute({
// turystack:if phone_proof
        channel: 'email',
// turystack:end
        user_id: found.user.user_id,
      }, { reader })
// turystack:end
    }

// turystack:end
// turystack:if email_verification && !sign_up_phone_code
    // Only an address the provider vouches for links an account.
    const userEmailVerified = found?.user.isEmailVerified() ?? true
    const firstProof = found?.linkNeeded === true && !userEmailVerified

    // Whoever opened the account never proved the address: their password and sessions end here.
    if (found && firstProof) {
      const userProved = await this.verifyUserEmailUseCase.execute({
        drop_password: true,
        user_id: found.user.user_id,
      }, { reader })
      await this.revokeSessionsUseCase.execute({
        reason: 'password_changed',
        user_id: found.user.user_id,
      }, { reader })

      return userProved
    }

// turystack:end
    if (found) {
      return found.user
    }

// turystack:if open_sign_up
    await this.verifySignUpClientUseCase.execute({
      transaction_id: input.transaction_id,
    })

// turystack:if sign_up_phone_code
    // The provider vouches for no number: the page asks for one and comes back with the code sent to it.
    if (phone === undefined || phoneCode === undefined) {
      throw new iamExceptions.phoneRequired()
    }

    await this.consumeOtpUseCase.execute({
      code: phoneCode,
      purpose: 'sign_up',
      target: phone,
    }, { reader })

// turystack:end
// turystack:if phone_required && !phone_proof
    // The provider vouches for no number: the page asks for one and comes back with it.
    if (phone === undefined) {
      throw new iamExceptions.phoneRequired()
    }

// turystack:end
    const userCreated = await this.createUserUseCase.execute({
      locale: input.locale,
// turystack:if phone_required
      phone,
// turystack:end
      social_identity: profile,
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
// turystack:else
    throw new iamExceptions.signUpClosed()
// turystack:end
  }
}
