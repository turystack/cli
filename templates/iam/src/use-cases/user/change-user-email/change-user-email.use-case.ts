// turystack:file-if email_proof
import { Inject, Injectable } from '@nestjs/common'

import { ClockService } from '@turystack/nestjs-context'
import {
  InjectRepository,
  type Repository,
  Transactional,
} from '@turystack/nestjs-database'
import { eventIdentifier } from '@turystack/nestjs-events'
import { PublisherService } from '@turystack/nestjs-events/publisher'
import { NotificationService } from '@turystack/nestjs-notifications'

import { iamExceptions } from '@/support/iam.exceptions.js'

import { emailChangedTopic } from '@/notifications/email-changed.topic.js'
import {
  User,
  UserEmailChanged,
} from '@/entities/user/index.js'
import type { ChangeUserEmailInput, ChangeUserEmailOptions } from '@/use-cases/user/change-user-email/change-user-email.types.js'

// The notice leaves once the change is durable: to the address left, when it was proved, and to the new one.
@Injectable()
export class ChangeUserEmailUseCase {
  constructor(
    @InjectRepository('iam_user')
    private readonly userRepository: Repository<'iam_user'>,
    @Inject(ClockService)
    private readonly clockService: ClockService,
    @Inject(NotificationService)
    private readonly notificationService: NotificationService,
    @Inject(PublisherService)
    private readonly publisherService: PublisherService,
  ) {}

  @Transactional()
  async execute(input: ChangeUserEmailInput, options: ChangeUserEmailOptions): Promise<User> {
    const user = await this.userRepository.findByIdOrThrow(
      input.user_id,
      () =>
        new iamExceptions.userNotFound({
          user_id: input.user_id,
        }),
      { reader: options.reader },
    )

    user.checkIfCanChangeEmailTo(input.email)

    const email = User.normalizeEmail(input.email)
    const emailTaken = await this.userRepository.exists({ reader: options.reader,
// turystack:if email_verification && sign_up_phone_code
// turystack:if contact_claim_by_either
      where: (fields, { and, eq, isNotNull, isNull, ne, or }) =>
// turystack:else
      where: (fields, { and, eq, isNotNull, ne }) =>
// turystack:end
        and(
          eq(fields.email, email),
// turystack:if contact_claim_by_either
          or(isNotNull(fields.email_verified_at), isNull(fields.phone_verified_at)),
// turystack:else
          isNotNull(fields.email_verified_at),
// turystack:end
          ne(fields.user_id, user.user_id),
        ),
// turystack:else
      where: (fields, { and, eq, ne }) =>
        and(eq(fields.email, email), ne(fields.user_id, user.user_id)),
// turystack:end
      withDeleted: true,
    })

    if (emailTaken) {
      throw new iamExceptions.emailTaken()
    }

    const userEmailChanged = await this.userRepository.updateById(
      user.user_id,
      user.emailChangeTo(email, this.clockService.now()), { reader: options.reader },
    )
// turystack:if email_required
    const userEmailVerified = user.isEmailVerified()
    const recipients = userEmailVerified
      ? [
          user.email,
          email,
        ]
      : [
          email,
        ]
// turystack:else
    const leftAddress = user.email
    const recipients =
      leftAddress === null
        ? [
            email,
          ]
        : [
            leftAddress,
            email,
          ]
// turystack:end
    const identifier = eventIdentifier(userEmailChanged.user_id, userEmailChanged.updated_at)

    this.publisherService.publish(UserEmailChanged, {
      ...userEmailChanged,
      identifier,
    })

    // One change, two addresses: each delivery is keyed by its recipient.
    this.notificationService.send(emailChangedTopic, {
      identifier,
      payload: {
        email,
      },
      recipient_contacts: recipients.map((address) => ({
        email: address,
        locale: user.locale,
      })),
    })

    return userEmailChanged
  }
}
