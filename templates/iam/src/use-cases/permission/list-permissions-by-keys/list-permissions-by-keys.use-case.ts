import { Injectable } from '@nestjs/common'

import { InjectRepository, type Repository } from '@turystack/nestjs-database'

import type { Permission } from '@/entities/permission/index.js'
import type { ListPermissionsByKeysInput, ListPermissionsByKeysOptions } from '@/use-cases/permission/list-permissions-by-keys/list-permissions-by-keys.types.js'

@Injectable()
export class ListPermissionsByKeysUseCase {
  constructor(
    @InjectRepository('iam_permission')
    private readonly permissionRepository: Repository<'iam_permission'>,
  ) {}

  async execute(input: ListPermissionsByKeysInput, options: ListPermissionsByKeysOptions): Promise<Permission[]> {
    if (input.keys.length === 0) {
      return []
    }

    return this.permissionRepository.findMany({ reader: options.reader,
      where: (fields, { inArray }) =>
        inArray(fields.key, [
          ...input.keys,
        ]),
    })
  }
}
