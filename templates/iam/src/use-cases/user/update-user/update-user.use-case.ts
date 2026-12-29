import { Inject, Injectable } from '@nestjs/common'

import {
  InjectRepository,
  type Repository,
  Transactional,
} from '@turystack/nestjs-database'
import { eventIdentifier } from '@turystack/nestjs-events'
import { PublisherService } from '@turystack/nestjs-events/publisher'

import {
// turystack:if email && !email_proof
  User,
// turystack:end
  UserUpdated,
} from '@/entities/user/index.js'
import { iamExceptions } from '@/support/iam.exceptions.js'

import type { UpdateUserInput, UpdateUserOptions } from '@/use-cases/user/update-user/update-user.types.js'

@Injectable()
export class UpdateUserUseCase {
  constructor(
    @InjectRepository('iam_user')
    private readonly userRepository: Repository<'iam_user'>,
    @Inject(PublisherService)
    private readonly publisherService: PublisherService,
  ) {}

  @Transactional()
  async execute(input: UpdateUserInput, options: UpdateUserOptions) {
    const user = await this.userRepository.findByIdOrThrow(
      input.user_id,
      () =>
        new iamExceptions.userNotFound({
          user_id: input.user_id,
        }), { reader: options.reader },
    )
// turystack:if email && !email_proof
    const email =
      typeof input.email === 'string'
        ? User.normalizeEmail(input.email)
        : input.email

    if (email !== undefined && email !== null) {
      const emailTaken = await this.userRepository.exists({ reader: options.reader,
        where: (fields, { and, eq, ne }) =>
          and(eq(fields.email, email), ne(fields.user_id, input.user_id)),
        withDeleted: true,
      })

      if (emailTaken) {
        throw new iamExceptions.emailTaken()
      }
    }

// turystack:end
// turystack:if phone && !phone_proof
    const phone = input.phone

// turystack:if phone_required
    if (phone !== undefined) {
// turystack:else
    if (phone !== undefined && phone !== null) {
// turystack:end
      const phoneTaken = await this.userRepository.exists({ reader: options.reader,
        where: (fields, { and, eq, ne }) =>
          and(eq(fields.phone, phone), ne(fields.user_id, input.user_id)),
        withDeleted: true,
      })

      if (phoneTaken) {
        throw new iamExceptions.phoneTaken()
      }
    }

// turystack:end
    user.edit({
      avatar_url: input.avatar_url,
// turystack:if email && !email_proof
      email,
// turystack:end
      locale: input.locale,
      name: input.name,
// turystack:if phone && !phone_proof
      phone,
// turystack:end
      time_zone: input.time_zone,
    })

    const userDirty = user.isDirty()

    if (!userDirty) {
      return user
    }

    const userChanges = user.changes()
    const userUpdated = await this.userRepository.update(user, { reader: options.reader })

    this.publisherService.publish(UserUpdated, {
      ...userUpdated,
      changes: userChanges,
      identifier: eventIdentifier(userUpdated.user_id, userUpdated.updated_at),
    })

    return userUpdated
  }
}
