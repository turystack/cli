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
import type { ChangeUserPasswordInput, ChangeUserPasswordOptions } from '@/use-cases/user/change-user-password/change-user-password.types.js'

@Injectable()
export class ChangeUserPasswordUseCase {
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
  async execute(input: ChangeUserPasswordInput, options: ChangeUserPasswordOptions): Promise<User> {
    const user = await this.userRepository.findByIdOrThrow(
      input.user_id,
      () =>
        new iamExceptions.userNotFound({
          user_id: input.user_id,
        }), { reader: options.reader },
    )

    await user.checkIfCanChangePassword(input.current_password)

    const checkedHash = user.password_hash
    const [userPasswordChanged] = await this.userRepository.updateMany({ reader: options.reader,
      data: {
        password_changed_at: this.clockService.now(),
        password_hash: await User.hash(input.password),
      },
      where: (fields, { and, eq, isNull }) =>
        and(
          eq(fields.user_id, user.user_id),
          checkedHash === null
            ? isNull(fields.password_hash)
            : eq(fields.password_hash, checkedHash),
        ),
    })

    // Changed or dropped by someone else since the current one was checked.
    if (!userPasswordChanged) {
      throw new iamExceptions.currentPasswordIncorrect()
    }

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
