import { Injectable } from '@nestjs/common'

import { InjectRepository, type Repository } from '@turystack/nestjs-database'

import { iamExceptions } from '@/support/iam.exceptions.js'

import type { User } from '@/entities/user/index.js'
import type { GetUserInput, GetUserOptions } from '@/use-cases/user/get-user/get-user.types.js'

@Injectable()
export class GetUserUseCase {
  constructor(
    @InjectRepository('iam_user')
    private readonly userRepository: Repository<'iam_user'>,
  ) {}

  execute(input: GetUserInput, options: GetUserOptions): Promise<User> {
    return this.userRepository.findByIdOrThrow(
      input.user_id,
      () =>
        new iamExceptions.userNotFound({
          user_id: input.user_id,
        }), { reader: options.reader },
    )
  }
}
