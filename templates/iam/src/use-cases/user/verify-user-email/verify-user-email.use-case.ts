// turystack:file-if email_verification
import { Inject, Injectable } from '@nestjs/common'

import { ClockService } from '@turystack/nestjs-context'
import { InjectRepository, type Repository } from '@turystack/nestjs-database'
import { eventIdentifier } from '@turystack/nestjs-events'
import { PublisherService } from '@turystack/nestjs-events/publisher'

// turystack:if email_verification && !sign_up_phone_code
import {
  UserEmailVerified,
  UserPasswordChanged,
} from '@/entities/user/index.js'
// turystack:else
import { iamExceptions } from '@/support/iam.exceptions.js'
import { UserEmailVerified } from '@/entities/user/index.js'
// turystack:end
import type { User } from '@/entities/user/index.js'
import type { VerifyUserEmailInput, VerifyUserEmailOptions } from '@/use-cases/user/verify-user-email/verify-user-email.types.js'

@Injectable()
export class VerifyUserEmailUseCase {
  constructor(
    @InjectRepository('iam_user')
    private readonly userRepository: Repository<'iam_user'>,
    @Inject(ClockService)
    private readonly clockService: ClockService,
    @Inject(PublisherService)
    private readonly publisherService: PublisherService,
  ) {}

  async execute(input: VerifyUserEmailInput, options: VerifyUserEmailOptions): Promise<User> {
    const now = this.clockService.now()
// turystack:if email_verification && sign_up_phone_code
    const user = await this.userRepository.findByIdOrThrow(
      input.user_id,
      () =>
        new iamExceptions.userNotFound({
          user_id: input.user_id,
        }), { reader: options.reader },
    )
    const emailTaken = await this.userRepository.exists({ reader: options.reader,
// turystack:if contact_claim_by_either
      where: (fields, { and, eq, isNotNull, isNull, ne, or }) =>
// turystack:else
      where: (fields, { and, eq, isNotNull, ne }) =>
// turystack:end
        and(
          eq(fields.email, user.email),
// turystack:if contact_claim_by_either
          or(isNotNull(fields.email_verified_at), isNull(fields.phone_verified_at)),
// turystack:else
          isNotNull(fields.email_verified_at),
// turystack:end
          ne(fields.user_id, user.user_id),
        ),
      withDeleted: true,
    })

    if (emailTaken) {
      throw new iamExceptions.emailTaken()
    }

// turystack:end
    const userEmailVerified = await this.userRepository.updateById(input.user_id, {
      email_verified_at: now,
// turystack:if email_verification && !sign_up_phone_code
      ...(input.drop_password
        ? {
            failed_sign_in_attempts: 0,
            password_changed_at: now,
            password_hash: null,
// turystack:if phone_proof
            // A number proved by whoever never proved the address is not the owner's.
            phone: null,
            phone_verified_at: null,
// turystack:end
            sign_in_unlocks_at: null,
          }
        : {}),
// turystack:end
    }, { reader: options.reader })

    const identifier = eventIdentifier(userEmailVerified.user_id, userEmailVerified.updated_at)

    this.publisherService.publish(UserEmailVerified, {
      ...userEmailVerified,
      identifier,
    })

// turystack:if email_verification && !sign_up_phone_code
    if (input.drop_password) {
      this.publisherService.publish(UserPasswordChanged, {
        ...userEmailVerified,
        identifier,
      })
    }

// turystack:end
    return userEmailVerified
  }
}
