import { Inject, Injectable } from '@nestjs/common'

import { InjectRepository, type Repository } from '@turystack/nestjs-database'
import { PublisherService } from '@turystack/nestjs-events/publisher'

import {
  UserRoleCreated,
} from '@/entities/user-role/index.js'
import { iamExceptions } from '@/support/iam.exceptions.js'

import type { UserRole } from '@/entities/user-role/index.js'
import type { CreateUserRoleInput, CreateUserRoleOptions } from '@/use-cases/user-role/create-user-role/create-user-role.types.js'

@Injectable()
export class CreateUserRoleUseCase {
  constructor(
    @InjectRepository('iam_user_role')
    private readonly userRoleRepository: Repository<'iam_user_role'>,
    @Inject(PublisherService)
    private readonly publisherService: PublisherService,
  ) {}

  async execute(input: CreateUserRoleInput, options: CreateUserRoleOptions): Promise<UserRole> {
    const held = await this.userRoleRepository.exists({ reader: options.reader,
      where: (fields, { and, eq }) =>
        and(
          eq(fields.user_id, input.user_id),
          eq(fields.audience, input.role.audience),
        ),
    })

    if (held) {
      throw new iamExceptions.alreadyMember()
    }

    const userRoleCreated = await this.userRoleRepository.insert({
      audience: input.role.audience,
      role_id: input.role.role_id,
      user_id: input.user_id,
    }, { reader: options.reader })

    this.publisherService.publish(UserRoleCreated, userRoleCreated)

    return userRoleCreated
  }
}
