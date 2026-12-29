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
  type UserRole,
  UserRoleDeleted,
} from '@/entities/user-role/index.js'
import type { DeleteUserRoleInput, DeleteUserRoleOptions } from '@/use-cases/user-role/delete-user-role/delete-user-role.types.js'

@Injectable()
export class DeleteUserRoleUseCase {
  constructor(
    @InjectRepository('iam_user_role')
    private readonly userRoleRepository: Repository<'iam_user_role'>,
    @Inject(PublisherService)
    private readonly publisherService: PublisherService,
  ) {}

  @Transactional()
  async execute(input: DeleteUserRoleInput, options: DeleteUserRoleOptions): Promise<UserRole> {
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

    userRole.checkIfCanRemove(userRole.role, userRoleWithinReach)

    const userRoleDeleted = await this.userRoleRepository.softDeleteById(
      userRole.user_role_id, { reader: options.reader },
    )

    this.publisherService.publish(UserRoleDeleted, {
      ...userRoleDeleted,
      identifier: eventIdentifier(userRoleDeleted.user_role_id, userRoleDeleted.updated_at),
    })

    return userRoleDeleted
  }
}
