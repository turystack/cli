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
    const organizationId = input.organization_id
    const scope = organizationId === undefined ? 'platform' : 'organization'
    const role = await this.roleRepository.findFirstOrThrow(
      { reader: options.reader,
        where: (fields, { and, eq, isNull, or }) =>
          organizationId === undefined
            ? eq(fields.role_id, input.role_id)
            : and(
                eq(fields.role_id, input.role_id),
                or(
                  and(
                    isNull(fields.organization_id),
                    eq(fields.kind, 'environment'),
                  ),
                  eq(fields.organization_id, organizationId),
                ),
              ),
        with: ROLE_RELATIONS,
      },
      () => new iamExceptions.roleUnavailable(),
    )
    const roleInUse = role.isInUse(role)
    const roleWithinReach = role.isWithinReachOf(
      Role.keysOf(role.role_permissions),
      input.actor,
      scope,
    )

    role.checkIfCanDelete(roleInUse, roleWithinReach, scope)

    const roleDeleted = await this.roleRepository.softDeleteById(role.role_id, { reader: options.reader })

    this.publisherService.publish(RoleDeleted, {
      ...roleDeleted,
      identifier: eventIdentifier(roleDeleted.role_id, roleDeleted.updated_at),
    })

    return roleDeleted
  }
}
