import { Inject, Injectable } from '@nestjs/common'

import { type ReaderOf, systemReader } from '@turystack/nestjs-context'

import { Transactional } from '@turystack/nestjs-database'

// turystack:if invitation_code && !sign_in_password || phone_required && sign_in_social && invite_to_email
import { iamExceptions } from '@/support/iam.exceptions.js'
// turystack:end
// turystack:if invite_to_phone && invite_to_email || invite_to_phone && email_verification && !sign_up_phone_code && invitation_code
import { User } from '@/entities/user/index.js'
// turystack:else
import type { User } from '@/entities/user/index.js'
// turystack:end
// turystack:if sign_in_social
import type { UserSocialIdentityProfile } from '@/entities/user-social-identity/index.js'
// turystack:end
import type { AcceptInvitationOrchestratorInput } from '@/orchestrators/invitation/accept-invitation/accept-invitation.types.js'
import { ClaimInvitationUseCase } from '@/use-cases/invitation/claim-invitation/index.js'
import { GetAcceptableInvitationUseCase } from '@/use-cases/invitation/get-acceptable-invitation/index.js'
import { CreateMembershipUseCase } from '@/use-cases/membership/create-membership/index.js'
import { VerifyOrganizationAdmissionUseCase } from '@/use-cases/organization/verify-organization-admission/index.js'
// turystack:if invitation_code || invite_to_email && sign_up_phone_code || account_form && invitation_email_code
import { ConsumeOtpUseCase } from '@/use-cases/otp/consume-otp/index.js'
// turystack:end
// turystack:if email_verification && !sign_up_phone_code && invitation_code || email_verification && !sign_up_phone_code && sign_in_social
import { RevokeSessionsUseCase } from '@/use-cases/session/revoke-sessions/index.js'
// turystack:end
// turystack:if sign_in_social && email_proof
import { CreateUserSocialIdentityUseCase } from '@/use-cases/user-social-identity/create-user-social-identity/index.js'
// turystack:end
// turystack:if sign_in_social
import { FindSocialUserUseCase } from '@/use-cases/user/find-social-user/index.js'
// turystack:end
// turystack:if account_form
import { FindUserUseCase } from '@/use-cases/user/find-user/index.js'
// turystack:end
// turystack:if invitation_code || sign_in_social
import { ChangeUserLastSignInUseCase } from '@/use-cases/user/change-user-last-sign-in/index.js'
// turystack:end
// turystack:if invite_to_phone && account_form
import { type CreateUserInput, CreateUserUseCase } from '@/use-cases/user/create-user/index.js'
// turystack:else
import { CreateUserUseCase } from '@/use-cases/user/create-user/index.js'
// turystack:end
// turystack:if email_verification && !sign_up_phone_code && invitation_code || email_verification && !sign_up_phone_code && sign_in_social
import { VerifyUserEmailUseCase } from '@/use-cases/user/verify-user-email/index.js'
// turystack:end
// turystack:if sign_in_password
import { VerifyUserPasswordUseCase } from '@/use-cases/user/verify-user-password/index.js'
// turystack:end

@Injectable()
export class AcceptInvitationOrchestrator {
  constructor(
    @Inject(GetAcceptableInvitationUseCase)
    private readonly getAcceptableInvitationUseCase: GetAcceptableInvitationUseCase,
    @Inject(VerifyOrganizationAdmissionUseCase)
    private readonly verifyOrganizationAdmissionUseCase: VerifyOrganizationAdmissionUseCase,
// turystack:if account_form
    @Inject(FindUserUseCase)
    private readonly findUserUseCase: FindUserUseCase,
// turystack:end
// turystack:if sign_in_social
    @Inject(FindSocialUserUseCase)
    private readonly findSocialUserUseCase: FindSocialUserUseCase,
// turystack:end
// turystack:if sign_in_social && email_proof
    @Inject(CreateUserSocialIdentityUseCase)
    private readonly createUserSocialIdentityUseCase: CreateUserSocialIdentityUseCase,
// turystack:end
// turystack:if invitation_code || invite_to_email && sign_up_phone_code || account_form && invitation_email_code
    @Inject(ConsumeOtpUseCase)
    private readonly consumeOtpUseCase: ConsumeOtpUseCase,
// turystack:end
// turystack:if email_verification && !sign_up_phone_code && invitation_code || email_verification && !sign_up_phone_code && sign_in_social
    @Inject(VerifyUserEmailUseCase)
    private readonly verifyUserEmailUseCase: VerifyUserEmailUseCase,
    @Inject(RevokeSessionsUseCase)
    private readonly revokeSessionsUseCase: RevokeSessionsUseCase,
// turystack:end
// turystack:if invitation_code || sign_in_social
    @Inject(ChangeUserLastSignInUseCase)
    private readonly changeUserLastSignInUseCase: ChangeUserLastSignInUseCase,
// turystack:end
// turystack:if sign_in_password
    @Inject(VerifyUserPasswordUseCase)
    private readonly verifyUserPasswordUseCase: VerifyUserPasswordUseCase,
// turystack:end
    @Inject(CreateUserUseCase)
    private readonly createUserUseCase: CreateUserUseCase,
    @Inject(CreateMembershipUseCase)
    private readonly createMembershipUseCase: CreateMembershipUseCase,
    @Inject(ClaimInvitationUseCase)
    private readonly claimInvitationUseCase: ClaimInvitationUseCase,
  ) {}

  @Transactional()
  async execute(input: AcceptInvitationOrchestratorInput) {
    // Nobody is signed in yet: the system reads, and the credential is what proves who asks.
    const reader = systemReader()

    const invitation = await this.getAcceptableInvitationUseCase.execute(input, { lock: 'update', reader })
// turystack:if invite_proof && account_form || invite_proof && invite_to_phone
    const contact = invitation.provedContactOf(input.token)
// turystack:end
// turystack:if invite_proof && !account_form && !invite_to_phone
    invitation.provedContactOf(input.token)
// turystack:end
// turystack:if invite_to_phone && !invite_proof
    const contact = invitation.phone
// turystack:end
// turystack:if invite_to_email && !invite_proof && account_form
    const contact = invitation.email
// turystack:end

    await this.verifyOrganizationAdmissionUseCase.execute({
      organization_id: invitation.organization_id,
      transaction_id: input.transaction_id,
    }, { reader })

// turystack:if account_form && sign_in_social
    const socialIdentity = input.social_identity
// turystack:if sign_in_password && invitation_code
    const formMethod = input.code === undefined ? 'password' : 'code'
// turystack:end
    const method = socialIdentity
      ? 'social'
// turystack:if sign_in_password && invitation_code
      : formMethod
// turystack:end
// turystack:if sign_in_password && !invitation_code
      : 'password'
// turystack:end
// turystack:if !sign_in_password
      : 'code'
// turystack:end
    const user = socialIdentity
// turystack:if invite_to_phone
      ? await this.joinWithProvider(socialIdentity, contact, input, reader)
// turystack:else
      ? await this.joinWithProvider(socialIdentity, input, reader)
// turystack:end
      : await this.joinWithForm(contact, input, reader)
// turystack:end
// turystack:if account_form && !sign_in_social
// turystack:if sign_in_password && invitation_code
    const method = input.code === undefined ? 'password' : 'code'
// turystack:end
    const user = await this.joinWithForm(contact, input, reader)
// turystack:end
// turystack:if !account_form
// turystack:if invite_to_phone
    const user = await this.joinWithProvider(input.social_identity, contact, input, reader)
// turystack:else
    const user = await this.joinWithProvider(input.social_identity, input, reader)
// turystack:end
// turystack:end

    await this.createMembershipUseCase.execute({
      organization_id: invitation.organization_id,
      role_id: invitation.role_id,
      user_id: user.user_id,
// turystack:if workspaces
      workspace_id: invitation.workspace_id,
// turystack:end
    }, { reader })
    await this.claimInvitationUseCase.execute({
      invitation_id: invitation.invitation_id,
      user_id: user.user_id,
    }, { reader })

    return {
// turystack:if account_form && sign_in_social || sign_in_password && invitation_code
      method,
// turystack:end
// turystack:if sign_in_password && !invitation_code && !sign_in_social
      method: 'password',
// turystack:end
// turystack:if !sign_in_password && !sign_in_social
      method: 'code',
// turystack:end
// turystack:if !account_form
      method: 'social',
// turystack:end
      organization_id: invitation.organization_id,
// turystack:if sign_in_password
      password_changed_at: user.password_changed_at,
// turystack:end
      user_id: user.user_id,
// turystack:if workspaces
      workspace_id: invitation.workspace_id,
// turystack:end
    } as const
  }

// turystack:if account_form
  private async joinWithForm(
    contact: string,
    input: AcceptInvitationOrchestratorInput,
    reader: ReaderOf<'system'>,
  ): Promise<User> {
// turystack:if invitation_identifier
    // Invited at one contact, a person signs in by whichever their account proved.
    const identifier = input.identifier ?? contact
    const existing = await this.findUserUseCase.execute({
      identifier,
    }, { reader })
// turystack:else
    const existing = await this.findUserUseCase.execute({
      email: contact,
    }, { reader })
// turystack:end
// turystack:if !invite_to_phone
// turystack:if sign_in_password
    const { name, password } = input
// turystack:else
    const { name } = input
// turystack:end
// turystack:if !phone_required
    const opensAccount =
// turystack:if sign_in_password
      !existing && name !== undefined && password !== undefined
// turystack:else
      !existing && name !== undefined && input.code === undefined
// turystack:end
    return opensAccount
      ? this.createUserUseCase.execute({
          email: contact,
          email_verified: true,
          locale: input.locale,
          name,
// turystack:if sign_in_password
          password,
// turystack:end
          time_zone: input.time_zone,
        }, { reader })
// turystack:if invitation_code
      : this.prove(contact, existing, input, reader)
// turystack:else
      : this.prove(contact, input, reader)
// turystack:end
// turystack:end
// turystack:if phone_required
    const { phone } = input
// turystack:if sign_up_phone_code
    const phoneCode = input.phone_code
// turystack:end
    const opensAccount =
// turystack:if sign_up_phone_code
      input.identifier === undefined &&
// turystack:end
      !existing &&
      name !== undefined &&
// turystack:if sign_in_password
      password !== undefined &&
// turystack:else
      input.code === undefined &&
// turystack:end
      phone !== undefined
// turystack:if sign_up_phone_code
      && phoneCode !== undefined
// turystack:end

// turystack:if sign_up_phone_code
    if (opensAccount) {
      await this.consumeOtpUseCase.execute({
        code: phoneCode,
        purpose: 'sign_up',
        target: phone,
      }, { reader })
    }

// turystack:end
    return opensAccount
      ? this.createUserUseCase.execute({
// turystack:if email
          email: contact,
// turystack:end
// turystack:if email_required
          email_verified: true,
// turystack:end
          locale: input.locale,
          name,
// turystack:if sign_in_password
          password,
// turystack:end
          phone,
          time_zone: input.time_zone,
        }, { reader })
// turystack:if sign_up_phone_code
// turystack:if invitation_code
      : this.prove(identifier, existing, input, reader)
// turystack:else
      : this.prove(identifier, input, reader)
// turystack:end
// turystack:else
// turystack:if invitation_code
      : this.prove(contact, existing, input, reader)
// turystack:else
      : this.prove(contact, input, reader)
// turystack:end
// turystack:end
// turystack:end
// turystack:else
    const newAccount =
      input.identifier === undefined && !existing
// turystack:if invite_to_email && phone_required || invitation_email_code
        ? await this.newAccountOf(contact, input, reader)
// turystack:else
        ? await this.newAccountOf(contact, input)
// turystack:end
        : undefined

    return newAccount
      ? this.createUserUseCase.execute(newAccount, { reader })
// turystack:if invitation_code
      : this.prove(identifier, existing, input, reader)
// turystack:else
      : this.prove(identifier, input, reader)
// turystack:end
// turystack:end
  }

// turystack:if invite_to_phone
  // The contact of the link comes proved. The other one the account asks for is typed, and proved by a code.
  private async newAccountOf(
    contact: string,
    input: AcceptInvitationOrchestratorInput,
// turystack:if invite_to_email && phone_required || invitation_email_code
    reader: ReaderOf<'system'>,
// turystack:end
  ): Promise<CreateUserInput | undefined> {
// turystack:if sign_in_password
    const { name, password } = input
    const incomplete = name === undefined || password === undefined
// turystack:else
    const { name } = input
    const incomplete = name === undefined || input.code !== undefined
// turystack:end

    if (incomplete) {
      return undefined
    }

    const account = {
      locale: input.locale,
      name,
// turystack:if sign_in_password
      password,
// turystack:end
      time_zone: input.time_zone,
    }
// turystack:if invite_to_email
    const invitedByEmail = User.isEmail(contact)

    if (invitedByEmail) {
// turystack:if phone_required
      const { phone } = input
      const phoneCode = input.phone_code

      if (phone === undefined || phoneCode === undefined) {
        return undefined
      }

      await this.consumeOtpUseCase.execute({
        code: phoneCode,
        purpose: 'sign_up',
        target: phone,
      }, { reader })

      return {
        ...account,
        email: contact,
// turystack:if email_required
        email_verified: true,
// turystack:end
        phone,
      }
// turystack:else
      return {
        ...account,
        email: contact,
        email_verified: true,
      }
// turystack:end
    }
// turystack:end
// turystack:if invitation_email

    const { email } = input
// turystack:end
// turystack:if invitation_email_code
    const emailCode = input.email_code

    if (email === undefined || emailCode === undefined) {
      return undefined
    }

    await this.consumeOtpUseCase.execute({
      code: emailCode,
      purpose: 'sign_up',
      target: email,
    }, { reader })
// turystack:end
// turystack:if invitation_email && !invitation_email_code

    if (email === undefined) {
      return undefined
    }
// turystack:end

    return {
      ...account,
// turystack:if invitation_email
      email,
// turystack:end
// turystack:if invitation_email_code
      email_verified: true,
// turystack:end
      phone: contact,
    }
  }

// turystack:end
// turystack:if sign_in_password && invitation_code
  // By a code sent to the address or its password. An address with no account is refused as a wrong one is, so no answer tells which it was.
// turystack:end
// turystack:if sign_in_password && !invitation_code
  // By the password. An address with no account is refused as a wrong one is, so no answer tells which it was.
// turystack:end
// turystack:if !sign_in_password
  // By a code sent to the address. An address with no account is refused as a wrong code is, so no answer tells which it was.
// turystack:end
  private async prove(
// turystack:if phone_proof
    identifier: string,
// turystack:else
    email: User['email'],
// turystack:end
// turystack:if invitation_code
    holder: User | undefined,
// turystack:end
    input: AcceptInvitationOrchestratorInput,
    reader: ReaderOf<'system'>,
  ): Promise<User> {
// turystack:if invitation_code
    const { code } = input

    if (code === undefined) {
// turystack:if sign_in_password
      return this.verifyUserPasswordUseCase.execute({
// turystack:if phone_proof
        identifier,
// turystack:else
        email,
// turystack:end
        password: input.password,
      }, { reader })
// turystack:else
      throw new iamExceptions.invalidCode()
// turystack:end
    }

    const otpConsumed = await this.consumeOtpUseCase.execute({
      code,
      purpose: 'sign_in',
// turystack:if phone_proof
      target: identifier,
// turystack:else
      target: email,
// turystack:end
      user_id: holder?.user_id ?? null,
    }, { reader })

// turystack:if email_verification && !sign_up_phone_code && invitation_code || email_verification && !sign_up_phone_code && sign_in_social
// turystack:if invite_to_phone
    const provesEmail = User.isEmail(identifier)
    const firstProof = provesEmail && holder?.isEmailVerified() === false
// turystack:else
    const firstProof = holder?.isEmailVerified() === false
// turystack:end

    // Whoever opened the account never proved the address: their password and sessions end here.
    if (firstProof) {
      await this.verifyUserEmailUseCase.execute({
        drop_password: true,
        user_id: otpConsumed.user_id,
      }, { reader })
      await this.revokeSessionsUseCase.execute({
        reason: 'password_changed',
        user_id: otpConsumed.user_id,
      }, { reader })
    }

// turystack:end
    return this.changeUserLastSignInUseCase.execute({
      user_id: otpConsumed.user_id,
    }, { reader })
// turystack:else
    return this.verifyUserPasswordUseCase.execute({
// turystack:if phone_proof
      identifier,
// turystack:else
      email,
// turystack:end
      password: input.password,
    }, { reader })
// turystack:end
  }

// turystack:end
// turystack:if sign_in_social
  // The link is what invites; the provider only says who accepts, whatever the address it vouches for.
  private async joinWithProvider(
    profile: UserSocialIdentityProfile,
// turystack:if invite_to_phone
    contact: string,
// turystack:end
    input: AcceptInvitationOrchestratorInput,
    reader: ReaderOf<'system'>,
  ): Promise<User> {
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
      await this.verifyUserEmailUseCase.execute({
        drop_password: true,
        user_id: found.user.user_id,
      }, { reader })
      await this.revokeSessionsUseCase.execute({
        reason: 'password_changed',
        user_id: found.user.user_id,
      }, { reader })
    }

// turystack:end
    if (found) {
      return this.changeUserLastSignInUseCase.execute({
        user_id: found.user.user_id,
      }, { reader })
    }

// turystack:if invite_to_phone && !invite_to_email
    // The provider vouches for no number: the link is what proved this one.
    const phone = contact
// turystack:end
// turystack:if invite_to_phone && invite_to_email && phone_required
    // The provider vouches for no number: unless the link proved one, the page asks for it.
    const phone = await this.numberOf(contact, input, reader)
// turystack:end
// turystack:if invite_to_phone && invite_to_email && !phone_required
    const invitedByEmail = User.isEmail(contact)
    const phone = invitedByEmail ? undefined : contact
// turystack:end
// turystack:if !invite_to_phone
// turystack:if phone_required
    const { phone } = input
// turystack:if sign_up_phone_code
    const phoneCode = input.phone_code

    // The provider vouches for no number: the page asks for one and comes back with the code sent to it.
    if (phone === undefined || phoneCode === undefined) {
      throw new iamExceptions.phoneRequired()
    }

    await this.consumeOtpUseCase.execute({
      code: phoneCode,
      purpose: 'sign_up',
      target: phone,
    }, { reader })
// turystack:else

    // The provider vouches for no number: the page asks for one and comes back with it.
    if (phone === undefined) {
      throw new iamExceptions.phoneRequired()
    }
// turystack:end

// turystack:end
// turystack:end
    const userCreated = await this.createUserUseCase.execute({
      locale: input.locale,
// turystack:if phone_required || invite_to_phone
      phone,
// turystack:end
      social_identity: profile,
      time_zone: input.time_zone,
    }, { reader })

    return this.changeUserLastSignInUseCase.execute({
      user_id: userCreated.user_id,
    }, { reader })
  }
// turystack:end
// turystack:if sign_in_social && invite_to_phone && invite_to_email && phone_required

  private async numberOf(
    contact: string,
    input: AcceptInvitationOrchestratorInput,
    reader: ReaderOf<'system'>,
  ): Promise<User['phone']> {
    const invitedByEmail = User.isEmail(contact)

    if (!invitedByEmail) {
      return contact
    }

    const { phone } = input
    const phoneCode = input.phone_code

    if (phone === undefined || phoneCode === undefined) {
      throw new iamExceptions.phoneRequired()
    }

    await this.consumeOtpUseCase.execute({
      code: phoneCode,
      purpose: 'sign_up',
      target: phone,
    }, { reader })

    return phone
  }
// turystack:end
}
