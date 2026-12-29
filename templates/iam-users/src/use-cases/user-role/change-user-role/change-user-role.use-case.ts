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
  MEMBER_RELATIONS,
  UserRole,
  UserRoleChanged,
} from '@/entities/user-role/index.js'
import { Role } from '@/entities/role/index.js'
import type { ChangeUserRoleInput, ChangeUserRoleOptions } from '@/use-cases/user-role/change-user-role/change-user-role.types.js'

@Injectable()
export class ChangeUserRoleUseCase {
  constructor(
    @InjectRepository('iam_user_role')
    private readonly userRoleRepository: Repository<'iam_user_role'>,
    @Inject(PublisherService)
    private readonly publisherService: PublisherService,
  ) {}

  @Transactional()
  async execute(input: ChangeUserRoleInput, options: ChangeUserRoleOptions) {
    // Two removals at once would each leave the other as the last operator.
    await this.userRoleRepository.findMany({ reader: options.reader,
      columns: {
        user_role_id: true,
      },
      lock: 'update',
      where: (fields, { eq }) => eq(fields.audience, 'platform'),
    })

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
    const userRoleWithinReach = userRole.isWithinReach(userRole.role, input.actor)
    const newRoleWithinActor = Role.isWithin(input.role.keys, input.actor)
    const keepsOperator = UserRole.isOperator(input.role)

    userRole.checkIfCanChangeRole(
      userRole.role,
      userRoleWithinReach && newRoleWithinActor,
      keepsOperator,
    )

    userRole.changeRole(input.role.role_id)

    const userRoleDirty = userRole.isDirty()

    if (!userRoleDirty) {
      return userRole.describe(userRole, input.actor)
    }

    const userRoleChanges = userRole.changes()
    const userRoleChanged = await this.userRoleRepository.update(userRole, { reader: options.reader })
    const userRoleWithNewRole = await this.userRoleRepository.findByIdOrThrow(
      userRole.user_role_id,
      () => new iamExceptions.memberNotFound(),
      { reader: options.reader,
        with: MEMBER_RELATIONS,
      },
    )

    this.publisherService.publish(UserRoleChanged, {
      ...userRoleChanged,
      changes: userRoleChanges,
      identifier: eventIdentifier(userRoleChanged.user_role_id, userRoleChanged.updated_at),
    })

    return userRoleWithNewRole.describe(userRoleWithNewRole, input.actor)
  }
}
