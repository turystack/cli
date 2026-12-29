// turystack:file-if sign_in_password
import { Inject, Injectable } from '@nestjs/common'

import { ClockService } from '@turystack/nestjs-context'
// turystack:if notice_email
import { InjectRepository, type Repository, Transactional } from '@turystack/nestjs-database'
// turystack:else
import { InjectRepository, type Repository } from '@turystack/nestjs-database'
// turystack:end
import { eventIdentifier } from '@turystack/nestjs-events'
import { PublisherService } from '@turystack/nestjs-events/publisher'
// turystack:if notice_email
import { NotificationService } from '@turystack/nestjs-notifications'
// turystack:end

import { iamExceptions } from '@/support/iam.exceptions.js'

import {
  User,
  UserPasswordChanged,
} from '@/entities/user/index.js'
// turystack:if notice_email
import { passwordChangedTopic } from '@/notifications/password-changed.topic.js'
// turystack:end
import type { ResetUserPasswordInput, ResetUserPasswordOptions } from '@/use-cases/user/reset-user-password/reset-user-password.types.js'

// The reset's: the code that reached the address proved the person, and the address.
@Injectable()
export class ResetUserPasswordUseCase {
  constructor(
    @InjectRepository('iam_user')
    private readonly userRepository: Repository<'iam_user'>,
    @Inject(ClockService)
    private readonly clockService: ClockService,
    @Inject(PublisherService)
    private readonly publisherService: PublisherService,
// turystack:if notice_email
    @Inject(NotificationService)
    private readonly notificationService: NotificationService,
// turystack:end
  ) {}

// turystack:if notice_email
  @Transactional()
// turystack:end
  async execute(input: ResetUserPasswordInput, options: ResetUserPasswordOptions): Promise<User> {
    const now = this.clockService.now()
    const user = await this.userRepository.findByIdOrThrow(
      input.user_id,
      () =>
        new iamExceptions.userNotFound({
          user_id: input.user_id,
        }), { reader: options.reader },
    )

    const userPasswordChanged = await this.userRepository.updateById(user.user_id, {
// turystack:if email_verification && !sign_up_phone_code && phone_proof
      email_verified_at:
        user.email_verified_at ?? (input.proves_email ? now : null),
// turystack:end
// turystack:if email_verification && !sign_up_phone_code && !phone_proof
      email_verified_at: user.email_verified_at ?? now,
// turystack:end
      failed_sign_in_attempts: 0,
      password_changed_at: now,
      password_hash: await User.hash(input.password),
      sign_in_unlocks_at: null,
    }, { reader: options.reader })

    const identifier = eventIdentifier(userPasswordChanged.user_id, userPasswordChanged.updated_at)

    this.publisherService.publish(UserPasswordChanged, {
      ...userPasswordChanged,
      identifier,
    })
// turystack:if notice_email

    this.notificationService.send(passwordChangedTopic, {
      identifier,
      payload: {
        user_id: userPasswordChanged.user_id,
      },
      recipient_user_ids: [
        userPasswordChanged.user_id,
      ],
    })
// turystack:end

    return userPasswordChanged
  }
}
