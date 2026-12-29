import { Inject, Injectable } from '@nestjs/common'

import { ClockService } from '@turystack/nestjs-context'
import { InjectRepository, type Repository } from '@turystack/nestjs-database'
import { PublisherService } from '@turystack/nestjs-events/publisher'

import { iamExceptions } from '@/support/iam.exceptions.js'

// turystack:if sign_in_social
import {
  UserSocialIdentity,
  UserSocialIdentityCreated,
} from '@/entities/user-social-identity/index.js'
// turystack:end
import {
  User,
  UserCreated,
} from '@/entities/user/index.js'
import type { CreateUserInput, CreateUserOptions } from '@/use-cases/user/create-user/create-user.types.js'

@Injectable()
export class CreateUserUseCase {
  constructor(
    @InjectRepository('iam_user')
    private readonly userRepository: Repository<'iam_user'>,
// turystack:if sign_in_social
    @InjectRepository('iam_user_social_identity')
    private readonly userSocialIdentityRepository: Repository<'iam_user_social_identity'>,
// turystack:end
    @Inject(ClockService)
    private readonly clockService: ClockService,
    @Inject(PublisherService)
    private readonly publisherService: PublisherService,
  ) {}

// turystack:if account_form
  async execute(input: CreateUserInput, options: CreateUserOptions): Promise<User> {
// turystack:if sign_in_social
    const social = 'social_identity' in input

    if (social) {
      return this.registerSocial(input, options)
    }

// turystack:end
// turystack:if email_required
    const email = User.normalizeEmail(input.email)
// turystack:end
    const now = this.clockService.now()
// turystack:if email_required

    await this.checkIfAddressFree(email, () => new iamExceptions.alreadyRegistered(), options)
// turystack:end
// turystack:if sign_up_phone_code

    await this.checkIfPhoneFree(input.phone, () => new iamExceptions.alreadyRegistered(), options)
// turystack:end
// turystack:if phone_required && !phone_proof

    await this.checkIfPhoneFree(input.phone, () => new iamExceptions.phoneTaken(), options)
// turystack:end
// turystack:if email && !email_required

    const email = await this.freeAddressOf(input.email ?? null, options)
// turystack:end
// turystack:if invite_to_phone && !phone_required

    const phone = await this.freeNumberOf(input.phone, options)
// turystack:end

    const userCreated = await this.userRepository.insert({
// turystack:if email_required
      email,
      email_verified_at: input.email_verified ? now : null,
// turystack:end
// turystack:if email && !email_required
      email,
      email_verified_at: email === null ? null : now,
// turystack:end
// turystack:if sign_up_phone_code
      last_signed_in_at: now,
// turystack:end
// turystack:if !sign_up_phone_code && !invite_to_phone
      last_signed_in_at: input.email_verified ? now : null,
// turystack:end
// turystack:if !sign_up_phone_code && invite_to_phone
      last_signed_in_at: input.email_verified || phone ? now : null,
// turystack:end
      locale: input.locale,
      name: input.name,
// turystack:if sign_in_password
      password_changed_at: now,
      password_hash: await User.hash(input.password),
// turystack:end
// turystack:if phone_required
      phone: input.phone,
// turystack:end
// turystack:if sign_up_phone_code
      phone_verified_at: now,
// turystack:end
// turystack:if invite_to_phone && !phone_required
      phone,
      phone_verified_at: phone === null ? null : now,
// turystack:end
      time_zone: User.timeZoneOf(input.time_zone),
    }, { reader: options.reader })

    this.publisherService.publish(UserCreated, userCreated)

    return userCreated
  }

// turystack:end
// turystack:if account_form && sign_in_social
  private async registerSocial(
    input: Extract<
      CreateUserInput,
      {
        social_identity: unknown
      }
    >,
    options: CreateUserOptions,
  ): Promise<User> {
// turystack:end
// turystack:if !account_form
  async execute(input: CreateUserInput, options: CreateUserOptions): Promise<User> {
// turystack:end
// turystack:if sign_in_social
    const account = User.socialAccountOf(input.social_identity)

// turystack:if email_required
    await this.checkIfAddressFree(
      account.email,
      () => new iamExceptions.invalidCredentials(),
      options,
    )
// turystack:end
// turystack:if sign_up_phone_code
    await this.checkIfPhoneFree(input.phone, () => new iamExceptions.alreadyRegistered(), options)
// turystack:end
// turystack:if phone_required && !phone_proof
    await this.checkIfPhoneFree(input.phone, () => new iamExceptions.phoneTaken(), options)
// turystack:end
// turystack:if email && !email_required

    const email = await this.freeAddressOf(account.email, options)
// turystack:end
// turystack:if invite_to_phone && !phone_required

    const phone = await this.freeNumberOf(input.phone, options)
// turystack:end

    const userCreated = await this.userRepository.insert({
// turystack:if email_required
      email: account.email,
      email_verified_at: this.clockService.now(),
// turystack:end
// turystack:if email && !email_required
      email,
      email_verified_at: email === null ? null : this.clockService.now(),
// turystack:end
      locale: input.locale,
      name: account.name,
// turystack:if sign_in_password
      password_hash: null,
// turystack:end
// turystack:if phone_required
      phone: input.phone,
// turystack:end
// turystack:if sign_up_phone_code
      phone_verified_at: this.clockService.now(),
// turystack:end
// turystack:if invite_to_phone && !phone_required
      phone,
      phone_verified_at: phone === null ? null : this.clockService.now(),
// turystack:end
      time_zone: User.timeZoneOf(input.time_zone),
    }, { reader: options.reader })

    const userSocialIdentityCreated = await this.userSocialIdentityRepository.insert(
      UserSocialIdentity.linkOf(userCreated.user_id, input.social_identity), { reader: options.reader },
    )

    this.publisherService.publish(UserCreated, userCreated)
    this.publisherService.publish(UserSocialIdentityCreated, userSocialIdentityCreated)

    return userCreated
  }

// turystack:end
// turystack:if email && !email_required
  // The address is not what opens the account: one another account holds is left out, never a refusal.
  private async freeAddressOf(
    address: string | null,
    options: CreateUserOptions,
  ): Promise<string | null> {
    if (address === null) {
      return null
    }

    const email = User.normalizeEmail(address)
    const emailTaken = await this.userRepository.exists({ reader: options.reader,
      where: (fields, { eq }) => eq(fields.email, email),
      withDeleted: true,
    })

    return emailTaken ? null : email
  }
// turystack:end
// turystack:if invite_to_phone && !phone_required

  // The number is not what opens the account: one another account holds is left out, never a refusal.
  private async freeNumberOf(
    phone: string | undefined,
    options: CreateUserOptions,
  ): Promise<string | null> {
    if (phone === undefined) {
      return null
    }

    const phoneTaken = await this.userRepository.exists({ reader: options.reader,
      where: (fields, { eq }) => eq(fields.phone, phone),
      withDeleted: true,
    })

    return phoneTaken ? null : phone
  }
// turystack:end
// turystack:if phone_required

  // A removed account keeps its row, so its number stays taken.
  private async checkIfPhoneFree(
    phone: User['phone'],
    refusal: () => Error,
    options: CreateUserOptions,
  ): Promise<void> {
    const phoneTaken = await this.userRepository.exists({ reader: options.reader,
      where: (fields, { eq }) => eq(fields.phone, phone),
      withDeleted: true,
    })

    if (phoneTaken) {
      throw refusal()
    }
  }
// turystack:end
// turystack:if email_required

  // A removed account keeps its row, so its address stays taken.
  private async checkIfAddressFree(
    email: string,
    refusal: () => Error,
    options: CreateUserOptions,
  ): Promise<void> {
    const emailTaken = await this.userRepository.exists({ reader: options.reader,
// turystack:if email_verification && sign_up_phone_code
// turystack:if contact_claim_by_either
      where: (fields, { and, eq, isNotNull, isNull, or }) =>
        and(
          eq(fields.email, email),
          or(isNotNull(fields.email_verified_at), isNull(fields.phone_verified_at)),
        ),
// turystack:else
      where: (fields, { and, eq, isNotNull }) =>
        and(eq(fields.email, email), isNotNull(fields.email_verified_at)),
// turystack:end
// turystack:else
      where: (fields, { eq }) => eq(fields.email, email),
// turystack:end
      withDeleted: true,
    })

    if (emailTaken) {
      throw refusal()
    }
  }
// turystack:end
}
