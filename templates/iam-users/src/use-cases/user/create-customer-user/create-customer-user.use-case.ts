// turystack:file-if customer_by_team
import { Inject, Injectable } from '@nestjs/common'

import { InjectRepository, type Repository } from '@turystack/nestjs-database'
import { PublisherService } from '@turystack/nestjs-events/publisher'
import { NotificationService } from '@turystack/nestjs-notifications'

import { iamExceptions } from '@/support/iam.exceptions.js'

import { customerAccountTopic } from '@/notifications/customer-account.topic.js'
import {
  User,
  UserCreated,
} from '@/entities/user/index.js'
import type { CreateCustomerUserInput, CreateCustomerUserOptions } from '@/use-cases/user/create-customer-user/create-customer-user.types.js'

// Born without a password and with nothing proved: the person takes it by proving the contact.
@Injectable()
export class CreateCustomerUserUseCase {
  constructor(
    @InjectRepository('iam_user')
    private readonly userRepository: Repository<'iam_user'>,
    @Inject(NotificationService)
    private readonly notificationService: NotificationService,
    @Inject(PublisherService)
    private readonly publisherService: PublisherService,
  ) {}

  async execute(input: CreateCustomerUserInput, options: CreateCustomerUserOptions): Promise<User> {
// turystack:if email_required
    const email = User.normalizeEmail(input.email)
    // A removed account keeps its row, so its address stays taken.
    const emailTaken = await this.userRepository.exists({ reader: options.reader,
// turystack:if contact_claim_by_either
      where: (fields, { and, eq, isNotNull, isNull, or }) =>
        and(
          eq(fields.email, email),
          or(isNotNull(fields.email_verified_at), isNull(fields.phone_verified_at)),
        ),
// turystack:else
      where: (fields, { eq }) => eq(fields.email, email),
// turystack:end
      withDeleted: true,
    })

    if (emailTaken) {
      throw new iamExceptions.emailTaken()
    }

// turystack:end
// turystack:if phone_required
    // A removed account keeps its row, so its number stays taken.
    const phoneTaken = await this.userRepository.exists({ reader: options.reader,
      where: (fields, { eq }) => eq(fields.phone, input.phone),
      withDeleted: true,
    })

    if (phoneTaken) {
      throw new iamExceptions.phoneTaken()
    }

// turystack:end
    const userCreated = await this.userRepository.insert({
// turystack:if email_required
      email,
// turystack:end
      locale: input.locale,
      name: input.name,
// turystack:if phone_required
      phone: input.phone,
// turystack:end
      time_zone: User.timeZoneOf(undefined),
    }, { reader: options.reader })

    this.publisherService.publish(UserCreated, userCreated)

    this.notificationService.send(customerAccountTopic, {
      identifier: userCreated.user_id,
      payload: {
        user_id: userCreated.user_id,
      },
      recipient_contacts: [
        {
// turystack:if customer_notice_email
          email,
// turystack:else
          phone: input.phone,
// turystack:end
          locale: input.locale,
        },
      ],
    })

    return userCreated
  }
}
