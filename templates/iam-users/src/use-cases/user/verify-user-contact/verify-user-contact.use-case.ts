// turystack:file-if contact_claim
import { Inject, Injectable } from '@nestjs/common'

import { ClockService } from '@turystack/nestjs-context'
import { InjectRepository, type Repository } from '@turystack/nestjs-database'
import { eventIdentifier } from '@turystack/nestjs-events'
import { PublisherService } from '@turystack/nestjs-events/publisher'

import { iamExceptions } from '@/support/iam.exceptions.js'

import {
  type User,
// turystack:if email_proof
  UserEmailVerified,
// turystack:end
// turystack:if phone_proof
  UserPhoneVerified,
// turystack:end
} from '@/entities/user/index.js'
import type { VerifyUserContactInput, VerifyUserContactOptions } from '@/use-cases/user/verify-user-contact/verify-user-contact.types.js'

// The team typed the contact: whoever proves it for the first time takes the account.
@Injectable()
export class VerifyUserContactUseCase {
  constructor(
    @InjectRepository('iam_user')
    private readonly userRepository: Repository<'iam_user'>,
    @Inject(ClockService)
    private readonly clockService: ClockService,
    @Inject(PublisherService)
    private readonly publisherService: PublisherService,
  ) {}

  async execute(input: VerifyUserContactInput, options: VerifyUserContactOptions): Promise<User> {
    const user = await this.userRepository.findByIdOrThrow(
      input.user_id,
      () =>
        new iamExceptions.userNotFound({
          user_id: input.user_id,
        }), { reader: options.reader },
    )
// turystack:if email_proof && phone_proof

    return input.channel === 'email'
      ? this.verifyEmail(user, options)
      : this.verifyPhone(user, options)
  }

  private async verifyEmail(user: User, options: VerifyUserContactOptions): Promise<User> {
// turystack:end
// turystack:if email_proof
    const userEmailProved = user.isEmailVerified()

    if (userEmailProved) {
      return user
    }

    const userEmailVerified = await this.userRepository.updateById(user.user_id, {
      email_verified_at: this.clockService.now(),
    }, { reader: options.reader })

    this.publisherService.publish(UserEmailVerified, {
      ...userEmailVerified,
      identifier: eventIdentifier(userEmailVerified.user_id, userEmailVerified.updated_at),
    })

    return userEmailVerified
  }
// turystack:end
// turystack:if email_proof && phone_proof

  private async verifyPhone(user: User, options: VerifyUserContactOptions): Promise<User> {
// turystack:end
// turystack:if phone_proof
    const userPhoneProved = user.isPhoneVerified()

    if (userPhoneProved) {
      return user
    }

    const userPhoneVerified = await this.userRepository.updateById(user.user_id, {
      phone_verified_at: this.clockService.now(),
    }, { reader: options.reader })

    this.publisherService.publish(UserPhoneVerified, {
      ...userPhoneVerified,
      identifier: eventIdentifier(userPhoneVerified.user_id, userPhoneVerified.updated_at),
    })

    return userPhoneVerified
  }
// turystack:end
}
