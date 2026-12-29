import { Injectable } from '@nestjs/common'

import { InjectRepository, type Repository } from '@turystack/nestjs-database'

import { iamExceptions } from '@/support/iam.exceptions.js'

import { MEMBER_RELATIONS, UserRole } from '@/entities/user-role/index.js'
import type {
  ListUserDeletionBlockingInput,
  ListUserDeletionBlockingOptions,
} from '@/use-cases/user-role/list-user-deletion-blocking/list-user-deletion-blocking.types.js'

// What holds the account: the team it would leave with no operator.
@Injectable()
export class ListUserDeletionBlockingUseCase {
  constructor(
    @InjectRepository('iam_user_role')
    private readonly userRoleRepository: Repository<'iam_user_role'>,
  ) {}

  async execute(
    input: ListUserDeletionBlockingInput,
    options: ListUserDeletionBlockingOptions,
  ) {
    const userRoles = await this.userRoleRepository.findMany({
      reader: options.reader,
      where: (fields, { and, eq }) =>
        and(eq(fields.user_id, input.user_id), eq(fields.audience, 'platform')),
      with: MEMBER_RELATIONS,
    })

    return userRoles
      .filter((userRole) => UserRole.isLastOperator(userRole.role))
      .map(() => ({
        code: iamExceptions.lastOperator.code,
        count: 1,
      }))
  }
}
