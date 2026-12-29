import { Injectable } from '@nestjs/common'

import { InjectRepository, type Repository } from '@turystack/nestjs-database'

import { iamExceptions } from '@/support/iam.exceptions.js'

import { Role } from '@/entities/role/index.js'
import type { GetAssignableRoleInput, GetAssignableRoleOptions } from '@/use-cases/role/get-assignable-role/get-assignable-role.types.js'

// A role a member of the organization may be given or invited with, and the keys it grants.
@Injectable()
export class GetAssignableRoleUseCase {
  constructor(
    @InjectRepository('iam_role')
    private readonly roleRepository: Repository<'iam_role'>,
  ) {}

  async execute(input: GetAssignableRoleInput, options: GetAssignableRoleOptions) {
    const role = await this.roleRepository.findByIdOrThrow(
      input.role_id,
      () => new iamExceptions.roleUnavailable(),
      { reader: options.reader,
        with: {
          role_permissions: {
            with: {
              permission: {
                columns: {
                  key: true,
                },
              },
            },
          },
        },
      },
    )

    role.checkIfAvailableTo(
      input.organization_id,
      // An operator hands out roles in the platform alone.
      options.reader.kind === 'operator' ? 'platform' : 'organization',
    )

    return {
      key: role.key,
      keys: Role.keysOf(role.role_permissions),
      name: role.name,
      organization_id: role.organization_id,
      role_id: role.role_id,
    }
  }
}
