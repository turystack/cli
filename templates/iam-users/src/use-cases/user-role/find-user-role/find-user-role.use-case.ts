import { Injectable } from '@nestjs/common'

import { InjectRepository, type Repository } from '@turystack/nestjs-database'

import type { UserRole } from '@/entities/user-role/index.js'
import type { FindUserRoleInput, FindUserRoleOptions } from '@/use-cases/user-role/find-user-role/find-user-role.types.js'

@Injectable()
export class FindUserRoleUseCase {
  constructor(
    @InjectRepository('iam_user_role')
    private readonly userRoleRepository: Repository<'iam_user_role'>,
  ) {}

  execute(input: FindUserRoleInput, options: FindUserRoleOptions): Promise<UserRole | undefined> {
    return this.userRoleRepository.findFirst({ reader: options.reader,
      where: (fields, { and, eq }) =>
        and(
          eq(fields.user_id, input.user_id),
          eq(fields.audience, input.audience),
        ),
    })
  }
}
