import { Inject, Injectable } from '@nestjs/common'

import {
  InjectRepository,
  type Repository,
  Transactional,
} from '@turystack/nestjs-database'
import { eventIdentifier } from '@turystack/nestjs-events'
import { PublisherService } from '@turystack/nestjs-events/publisher'

import { iamExceptions } from '@/support/iam.exceptions.js'

import {
  Role,
  ROLE_RELATIONS,
  RoleDeleted,
} from '@/entities/role/index.js'
import type { DeleteRoleInput, DeleteRoleOptions } from '@/use-cases/role/delete-role/delete-role.types.js'

@Injectable()
export class DeleteRoleUseCase {
  constructor(
    @InjectRepository('iam_role')
    private readonly roleRepository: Repository<'iam_role'>,
    @Inject(PublisherService)
    private readonly publisherService: PublisherService,
  ) {}

  @Transactional()
  async execute(input: DeleteRoleInput, options: DeleteRoleOptions): Promise<Role> {
    const role = await this.roleRepository.findByIdOrThrow(
      input.role_id,
      () => new iamExceptions.roleUnavailable(),
      { reader: options.reader,
        with: ROLE_RELATIONS,
      },
    )
    const roleInUse = role.isInUse(role)
    const roleWithinReach = Role.isWithin(Role.keysOf(role.role_permissions), input.actor)

    role.checkIfCanDelete(roleInUse, roleWithinReach)

    const roleDeleted = await this.roleRepository.softDeleteById(role.role_id, { reader: options.reader })

    this.publisherService.publish(RoleDeleted, {
      ...roleDeleted,
      identifier: eventIdentifier(roleDeleted.role_id, roleDeleted.updated_at),
    })

    return roleDeleted
  }
}
