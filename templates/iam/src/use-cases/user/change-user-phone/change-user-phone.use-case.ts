// turystack:file-if phone_proof
import { Inject, Injectable } from '@nestjs/common'

import { ClockService } from '@turystack/nestjs-context'
import {
  InjectRepository,
  type Repository,
  Transactional,
} from '@turystack/nestjs-database'
import { eventIdentifier } from '@turystack/nestjs-events'
import { PublisherService } from '@turystack/nestjs-events/publisher'
// turystack:if email_proof
import { NotificationService } from '@turystack/nestjs-notifications'
// turystack:end

import { iamExceptions } from '@/support/iam.exceptions.js'

// turystack:if email_proof
import { phoneChangedTopic } from '@/notifications/phone-changed.topic.js'
import { Otp } from '@/entities/otp/index.js'
// turystack:end
import {
  type User,
  UserPhoneChanged,
} from '@/entities/user/index.js'
import type { ChangeUserPhoneInput, ChangeUserPhoneOptions } from '@/use-cases/user/change-user-phone/change-user-phone.types.js'

// turystack:if email_proof
// The notice leaves once the change is durable, to the address the person proved.
// turystack:end
@Injectable()
export class ChangeUserPhoneUseCase {
  constructor(
    @InjectRepository('iam_user')
    private readonly userRepository: Repository<'iam_user'>,
    @Inject(ClockService)
    private readonly clockService: ClockService,
// turystack:if email_proof
    @Inject(NotificationService)
    private readonly notificationService: NotificationService,
// turystack:end
    @Inject(PublisherService)
    private readonly publisherService: PublisherService,
  ) {}

  @Transactional()
  async execute(input: ChangeUserPhoneInput, options: ChangeUserPhoneOptions): Promise<User> {
    const user = await this.userRepository.findByIdOrThrow(
      input.user_id,
      () =>
        new iamExceptions.userNotFound({
          user_id: input.user_id,
        }), { reader: options.reader },
    )

    user.checkIfCanChangePhoneTo(input.phone)

    const phoneTaken = await this.userRepository.exists({ reader: options.reader,
      where: (fields, { and, eq, ne }) =>
        and(eq(fields.phone, input.phone), ne(fields.user_id, user.user_id)),
      withDeleted: true,
    })

    if (phoneTaken) {
      throw new iamExceptions.phoneTaken()
    }

    const userPhoneChanged = await this.userRepository.updateById(
      user.user_id,
      user.phoneChangeTo(input.phone, this.clockService.now()), { reader: options.reader },
    )
    const identifier = eventIdentifier(userPhoneChanged.user_id, userPhoneChanged.updated_at)

    this.publisherService.publish(UserPhoneChanged, {
      ...userPhoneChanged,
      identifier,
    })
// turystack:if email_proof

    const userEmailVerified = user.isEmailVerified()

    if (user.email !== null && userEmailVerified) {
      this.notificationService.send(phoneChangedTopic, {
        identifier,
        payload: {
          phone: Otp.maskDestination(input.phone),
        },
        recipient_contacts: [
          {
            email: user.email,
            locale: user.locale,
          },
        ],
      })
    }
// turystack:end

    return userPhoneChanged
  }
}
