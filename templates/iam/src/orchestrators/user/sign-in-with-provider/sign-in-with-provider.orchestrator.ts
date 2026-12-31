// turystack:file-if sign_in_social
import { Inject, Injectable } from '@nestjs/common'

// turystack:if open_sign_up
import { type ReaderOf, systemReader } from '@turystack/nestjs-context'
// turystack:else
import { systemReader } from '@turystack/nestjs-context'
// turystack:end

import { Transactional } from '@turystack/nestjs-database'
// turystack:if open_sign_up
import { omit } from '@turystack/utils'
// turystack:end

// turystack:if open_sign_up
import { Organization } from '@/entities/organization/index.js'
import { FOUNDER_ROLE_KEY } from '@/entities/role/index.js'
// turystack:end
// turystack:if phone_required || !open_sign_up
import { iamExceptions } from '@/support/iam.exceptions.js'
// turystack:end
import type { User } from '@/entities/user/index.js'
// turystack:if open_sign_up
import type { SignInWithProviderOrchestratorInput, SignInWithProviderOrchestratorResult } from '@/orchestrators/user/sign-in-with-provider/sign-in-with-provider.types.js'
// turystack:else
import type { SignInWithProviderOrchestratorInput } from '@/orchestrators/user/sign-in-with-provider/sign-in-with-provider.types.js'
// turystack:end
// turystack:if open_sign_up
import { CreateMembershipUseCase } from '@/use-cases/membership/create-membership/index.js'
import { ListMembershipsByUserIdUseCase } from '@/use-cases/membership/list-memberships-by-user-id/index.js'
import { CreateOrganizationUseCase } from '@/use-cases/organization/create-organization/index.js'
// turystack:end
// turystack:if open_sign_up && sign_up_phone_code
import { ConsumeOtpUseCase } from '@/use-cases/otp/consume-otp/index.js'
// turystack:end
// turystack:if open_sign_up
import { GetShippedRoleUseCase } from '@/use-cases/role/get-shipped-role/index.js'
// turystack:end
// turystack:if open_sign_up
import { GetSignInClientUseCase } from '@/use-cases/session/get-sign-in-client/index.js'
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
import { ChangeUserLastSignInUseCase } from '@/use-cases/user/change-user-last-sign-in/index.js'
import { CreateUserUseCase } from '@/use-cases/user/create-user/index.js'
// turystack:end
import { FindSocialUserUseCase } from '@/use-cases/user/find-social-user/index.js'
// turystack:if email_verification && !sign_up_phone_code
import { VerifyUserEmailUseCase } from '@/use-cases/user/verify-user-email/index.js'
// turystack:end
// turystack:if open_sign_up && workspaces
import { CreateWorkspaceUseCase } from '@/use-cases/workspace/create-workspace/index.js'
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
    @Inject(CreateOrganizationUseCase)
    private readonly createOrganizationUseCase: CreateOrganizationUseCase,
    @Inject(GetShippedRoleUseCase)
    private readonly getShippedRoleUseCase: GetShippedRoleUseCase,
// turystack:if workspaces
    @Inject(CreateWorkspaceUseCase)
    private readonly createWorkspaceUseCase: CreateWorkspaceUseCase,
// turystack:end
    @Inject(GetSignInClientUseCase)
    private readonly getSignInClientUseCase: GetSignInClientUseCase,
    @Inject(ListMembershipsByUserIdUseCase)
    private readonly listMembershipsByUserIdUseCase: ListMembershipsByUserIdUseCase,
    @Inject(ChangeUserLastSignInUseCase)
    private readonly changeUserLastSignInUseCase: ChangeUserLastSignInUseCase,
    @Inject(CreateMembershipUseCase)
    private readonly createMembershipUseCase: CreateMembershipUseCase,
// turystack:end
  ) {}

  @Transactional()
// turystack:if open_sign_up
  async execute(input: SignInWithProviderOrchestratorInput): Promise<SignInWithProviderOrchestratorResult> {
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

// turystack:if open_sign_up
      return this.signIn(userProved, input, reader)
// turystack:else
      return userProved
// turystack:end
    }

// turystack:end
    if (found) {
// turystack:if open_sign_up
      return this.signIn(found.user, input, reader)
// turystack:else
      return found.user
// turystack:end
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

    return {
      organization_id: await this.foundOrganization(userCreated, reader),
      user: userCreated,
    }
// turystack:else
    throw new iamExceptions.signUpClosed()
// turystack:end
  }
// turystack:if open_sign_up

  // An account that belongs nowhere founds its organization, as a new one does; any other only signs in.
  private async signIn(
    user: User,
    input: SignInWithProviderOrchestratorInput,
    reader: ReaderOf<'system'>,
  ): Promise<SignInWithProviderOrchestratorResult> {
    const client = await this.getSignInClientUseCase.execute({
      transaction_id: input.transaction_id,
    })
    const foundable = Organization.isFoundableThrough(client.organization_kind)

    if (!foundable) {
      return {
        user,
      }
    }

    // The write holds the account's row: the same request sent twice waits here, and then finds the organization.
    const userSignedIn = await this.changeUserLastSignInUseCase.execute({
      user_id: user.user_id,
    }, { reader })
    // Of any kind and in any state: an operator, or who is suspended, founds nothing by signing in.
    const memberships = await this.listMembershipsByUserIdUseCase.execute({
      user_id: user.user_id,
    }, { reader })

    if (memberships.length > 0) {
      return {
        user: userSignedIn,
      }
    }

    return {
      organization_id: await this.foundOrganization(userSignedIn, reader),
      user: userSignedIn,
    }
  }

  private async foundOrganization(
    user: User,
    reader: ReaderOf<'system'>,
  ): Promise<Organization['organization_id']> {
    const organizationCreated = await this.createOrganizationUseCase.execute({
      name: user.name,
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
      user_id: user.user_id,
    }, { reader })

    return organizationCreated.organization_id
  }
// turystack:end
}
