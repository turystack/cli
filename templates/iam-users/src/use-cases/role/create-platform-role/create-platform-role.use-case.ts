import { Inject, Injectable } from '@nestjs/common'

import {
  InjectRepository,
  type Repository,
  Transactional,
} from '@turystack/nestjs-database'
import { PublisherService } from '@turystack/nestjs-events/publisher'
import { unique } from '@turystack/utils'

import { iamExceptions } from '@/support/iam.exceptions.js'

import {
  Role,
  RoleCreated,
} from '@/entities/role/index.js'
import type { CreatePlatformRoleInput, CreatePlatformRoleOptions } from '@/use-cases/role/create-platform-role/create-platform-role.types.js'

// Exactly the keys asked, each a platform key, none added: what holds only some of the backoffice.
@Injectable()
export class CreatePlatformRoleUseCase {
  constructor(
    @InjectRepository('iam_role')
    private readonly roleRepository: Repository<'iam_role'>,
    @InjectRepository('iam_role_permission')
    private readonly rolePermissionRepository: Repository<'iam_role_permission'>,
    @Inject(PublisherService)
    private readonly publisherService: PublisherService,
  ) {}

  @Transactional()
  async execute(input: CreatePlatformRoleInput, options: CreatePlatformRoleOptions) {
    Role.checkIfGrantable(input.permissions)

    const keys = unique(input.permissions).sort()
    // A key the catalogue ships but the seed has not written grants nothing.
    const everyKeyFound = input.grants.length === keys.length

    if (!everyKeyFound) {
      throw new iamExceptions.permissionNotGrantable()
    }

    const key = Role.keyOf(input.name)
    const roleKeyTaken = await this.roleRepository.exists({ reader: options.reader,
      where: (fields, { eq }) => eq(fields.key, key),
      withDeleted: true,
    })

    if (roleKeyTaken) {
      throw new iamExceptions.roleAlreadyExists()
    }

    const roleCreated = await this.roleRepository.insert({
      audience: 'platform',
      created_by: input.created_by,
      description: null,
      key,
      name: input.name,
    }, { reader: options.reader })

    await this.rolePermissionRepository.insertMany(
      input.grants.map((grant) => ({
        created_by: input.created_by,
        permission_id: grant.permission_id,
        role_id: roleCreated.role_id,
      })),
    )

    this.publisherService.publish(RoleCreated, roleCreated)

    return {
      permissions: keys,
      role_id: roleCreated.role_id,
    }
  }
}
