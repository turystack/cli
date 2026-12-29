import { Inject, Injectable } from '@nestjs/common'

import {
  InjectRepository,
  type Repository,
  Transactional,
} from '@turystack/nestjs-database'
import { eventIdentifier } from '@turystack/nestjs-events'
import { PublisherService } from '@turystack/nestjs-events/publisher'

import { iamExceptions } from '@/support/iam.exceptions.js'

import { type User, UserDeleted } from '@/entities/user/index.js'
import type { DeleteUserInput, DeleteUserOptions } from '@/use-cases/user/delete-user/delete-user.types.js'

// Marks the account as deleted: its contacts stay reserved and nothing it wrote is erased.
@Injectable()
export class DeleteUserUseCase {
  constructor(
    @InjectRepository('iam_user')
    private readonly userRepository: Repository<'iam_user'>,
    @Inject(PublisherService)
    private readonly publisherService: PublisherService,
  ) {}

  @Transactional()
  async execute(input: DeleteUserInput, options: DeleteUserOptions): Promise<User> {
    const user = await this.userRepository.findByIdOrThrow(
      input.user_id,
      () =>
        new iamExceptions.userNotFound({
          user_id: input.user_id,
        }),
      { lock: 'update', reader: options.reader },
    )
    const userDeleted = await this.userRepository.softDeleteById(user.user_id, {
      reader: options.reader,
    })

    this.publisherService.publish(UserDeleted, {
      ...userDeleted,
      identifier: eventIdentifier(userDeleted.user_id, userDeleted.updated_at),
    })

    return userDeleted
  }
}
