// turystack:file-if sign_up_form
import { Inject, Injectable } from '@nestjs/common'

import { systemReader } from '@turystack/nestjs-context'

import { Transactional } from '@turystack/nestjs-database'

import { FOUNDER_ROLE_KEY } from '@/entities/role/index.js'
import type { SignUpOrchestratorInput, SignUpOrchestratorResult } from '@/orchestrators/user/sign-up/sign-up.types.js'
import { CreateMembershipUseCase } from '@/use-cases/membership/create-membership/index.js'
import { CreateOrganizationUseCase } from '@/use-cases/organization/create-organization/index.js'
// turystack:if sign_up_email_code || sign_up_phone_code
import { ConsumeOtpUseCase } from '@/use-cases/otp/consume-otp/index.js'
// turystack:end
import { GetShippedRoleUseCase } from '@/use-cases/role/get-shipped-role/index.js'
import { VerifySignUpClientUseCase } from '@/use-cases/session/verify-sign-up-client/index.js'
// turystack:if sign_up_email_code || sign_up_phone_code
import { ChangeUserLastSignInUseCase } from '@/use-cases/user/change-user-last-sign-in/index.js'
// turystack:end
import { CreateUserUseCase } from '@/use-cases/user/create-user/index.js'
// turystack:if sign_up_email_code || sign_up_phone_code
import { VerifySignUpUserUseCase } from '@/use-cases/user/verify-sign-up-user/index.js'
// turystack:end
// turystack:if workspaces
import { CreateWorkspaceUseCase } from '@/use-cases/workspace/create-workspace/index.js'
// turystack:end

@Injectable()
export class SignUpOrchestrator {
  constructor(
    @Inject(VerifySignUpClientUseCase)
    private readonly verifySignUpClientUseCase: VerifySignUpClientUseCase,
// turystack:if sign_up_email_code || sign_up_phone_code
    @Inject(ConsumeOtpUseCase)
    private readonly consumeOtpUseCase: ConsumeOtpUseCase,
    @Inject(VerifySignUpUserUseCase)
    private readonly verifySignUpUserUseCase: VerifySignUpUserUseCase,
    @Inject(ChangeUserLastSignInUseCase)
    private readonly changeUserLastSignInUseCase: ChangeUserLastSignInUseCase,
// turystack:end
    @Inject(CreateUserUseCase)
    private readonly createUserUseCase: CreateUserUseCase,
    @Inject(CreateOrganizationUseCase)
    private readonly createOrganizationUseCase: CreateOrganizationUseCase,
    @Inject(GetShippedRoleUseCase)
    private readonly getShippedRoleUseCase: GetShippedRoleUseCase,
// turystack:if workspaces
    @Inject(CreateWorkspaceUseCase)
    private readonly createWorkspaceUseCase: CreateWorkspaceUseCase,
// turystack:end
    @Inject(CreateMembershipUseCase)
    private readonly createMembershipUseCase: CreateMembershipUseCase,
  ) {}

  @Transactional()
  async execute(input: SignUpOrchestratorInput): Promise<SignUpOrchestratorResult> {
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

    const account = await this.verifySignUpUserUseCase.execute({
// turystack:if email_required
      email: input.email,
// turystack:end
// turystack:if phone_required
      phone: input.phone,
// turystack:end
    }, { reader })
    // An account that exists keeps its own name, contacts and credentials: it only gains the organization.
    const user = account
      ? await this.changeUserLastSignInUseCase.execute({
          user_id: account.user_id,
        }, { reader })
      : await this.createUserUseCase.execute({
// turystack:else
    const userCreated = await this.createUserUseCase.execute({
// turystack:end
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
    const organizationCreated = await this.createOrganizationUseCase.execute({
      name: input.organization_name,
    }, { reader })
    const founder = await this.getShippedRoleUseCase.execute({
      key: FOUNDER_ROLE_KEY,
    }, { reader })

// turystack:if workspaces
    await this.createWorkspaceUseCase.execute({
      is_default: true,
      name: organizationCreated.name,
      organization_id: organizationCreated.organization_id,
    }, { reader })
// turystack:end
    await this.createMembershipUseCase.execute({
      organization_id: organizationCreated.organization_id,
      role_id: founder.role_id,
// turystack:if sign_up_email_code || sign_up_phone_code
      user_id: user.user_id,
// turystack:else
      user_id: userCreated.user_id,
// turystack:end
    }, { reader })

    return {
// turystack:if sign_in_password && sign_up_email_code || sign_in_password && sign_up_phone_code
      // The code proved the account that existed: the password typed was never compared with its own.
      method: account ? 'code' : 'password',
// turystack:end
      organization_id: organizationCreated.organization_id,
// turystack:if sign_up_email_code || sign_up_phone_code
      user,
// turystack:else
      user: userCreated,
// turystack:end
    }
  }
}
