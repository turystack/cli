// turystack:file-if sign_in_code || invitation_code || sign_in_social || company && sign_up_email_code || company && sign_up_form && sign_up_phone_code
import { Inject, Injectable } from '@nestjs/common'

import { ClockService } from '@turystack/nestjs-context'
import { InjectRepository, type Repository } from '@turystack/nestjs-database'
import { eventIdentifier } from '@turystack/nestjs-events'
import { PublisherService } from '@turystack/nestjs-events/publisher'

import {
  UserLastSignInChanged,
} from '@/entities/user/index.js'
import { iamExceptions } from '@/support/iam.exceptions.js'

import type { User } from '@/entities/user/index.js'
import type { ChangeUserLastSignInInput, ChangeUserLastSignInOptions } from '@/use-cases/user/change-user-last-sign-in/change-user-last-sign-in.types.js'

@Injectable()
export class ChangeUserLastSignInUseCase {
  constructor(
    @InjectRepository('iam_user')
    private readonly userRepository: Repository<'iam_user'>,
    @Inject(ClockService)
    private readonly clockService: ClockService,
    @Inject(PublisherService)
    private readonly publisherService: PublisherService,
  ) {}

  async execute(input: ChangeUserLastSignInInput, options: ChangeUserLastSignInOptions): Promise<User> {
    const now = this.clockService.now()
    const user = await this.userRepository.findByIdOrThrow(
      input.user_id,
      () =>
        new iamExceptions.userNotFound({
          user_id: input.user_id,
        }), { reader: options.reader },
    )

    const userLastSignInChanged = await this.userRepository.updateById(user.user_id, {
      last_signed_in_at: now,
    }, { reader: options.reader })

    this.publisherService.publish(UserLastSignInChanged, {
      ...userLastSignInChanged,
      identifier: eventIdentifier(userLastSignInChanged.user_id, userLastSignInChanged.updated_at),
    })

    return userLastSignInChanged
  }
}
