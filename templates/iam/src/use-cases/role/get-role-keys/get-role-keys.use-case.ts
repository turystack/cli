import { Injectable } from '@nestjs/common'

import { InjectRepository, type Repository } from '@turystack/nestjs-database'

import { Role } from '@/entities/role/index.js'
import type { GetRoleKeysInput, GetRoleKeysOptions } from '@/use-cases/role/get-role-keys/get-role-keys.types.js'

// Every key a role grants, sorted: a role nobody grants anything answers none.
@Injectable()
export class GetRoleKeysUseCase {
  constructor(
    @InjectRepository('iam_role_permission')
    private readonly rolePermissionRepository: Repository<'iam_role_permission'>,
  ) {}

  async execute(input: GetRoleKeysInput, options: GetRoleKeysOptions): Promise<string[]> {
    const grants = await this.rolePermissionRepository.findMany({ reader: options.reader,
      where: (fields, { eq }) => eq(fields.role_id, input.role_id),
      with: {
        permission: {
          columns: {
            key: true,
          },
        },
      },
    })

    return Role.keysOf(grants).sort()
  }
}
