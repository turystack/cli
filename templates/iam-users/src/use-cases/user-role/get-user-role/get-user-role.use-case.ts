import { Injectable } from '@nestjs/common'

import { InjectRepository, type Repository } from '@turystack/nestjs-database'

import { iamExceptions } from '@/support/iam.exceptions.js'

import { MEMBER_RELATIONS } from '@/entities/user-role/index.js'
import type { GetUserRoleInput, GetUserRoleOptions } from '@/use-cases/user-role/get-user-role/get-user-role.types.js'

@Injectable()
export class GetUserRoleUseCase {
  constructor(
    @InjectRepository('iam_user_role')
    private readonly userRoleRepository: Repository<'iam_user_role'>,
  ) {}

  async execute(input: GetUserRoleInput, options: GetUserRoleOptions) {
    const userRole = await this.userRoleRepository.findFirstOrThrow(
      { reader: options.reader,
        where: (fields, { and, eq }) =>
          and(
            eq(fields.user_role_id, input.user_role_id),
            eq(fields.audience, 'platform'),
          ),
        with: MEMBER_RELATIONS,
      },
      () => new iamExceptions.memberNotFound(),
    )

    return userRole.describe(userRole, input.actor)
  }
}
