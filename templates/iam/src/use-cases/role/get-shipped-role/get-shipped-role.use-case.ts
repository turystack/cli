import { Injectable } from '@nestjs/common'

import { InjectRepository, type Repository } from '@turystack/nestjs-database'

import { iamExceptions } from '@/support/iam.exceptions.js'

import type { Role } from '@/entities/role/index.js'
import type { GetShippedRoleInput, GetShippedRoleOptions } from '@/use-cases/role/get-shipped-role/get-shipped-role.types.js'

// A role the product ships, by its key; missing means the seed has not run.
@Injectable()
export class GetShippedRoleUseCase {
  constructor(
    @InjectRepository('iam_role')
    private readonly roleRepository: Repository<'iam_role'>,
  ) {}

  execute(input: GetShippedRoleInput, options: GetShippedRoleOptions): Promise<Role> {
    return this.roleRepository.findFirstOrThrow(
      { reader: options.reader,
        where: (fields, { and, eq, isNull }) =>
          and(eq(fields.key, input.key), isNull(fields.organization_id)),
      },
      () =>
        new iamExceptions.roleNotFound({
          key: input.key,
        }),
    )
  }
}
