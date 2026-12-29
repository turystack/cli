import { Inject, Injectable } from '@nestjs/common'

import {
  InjectRepository,
  type Repository,
  Transactional,
} from '@turystack/nestjs-database'
import { eventIdentifier } from '@turystack/nestjs-events'
import { PublisherService } from '@turystack/nestjs-events/publisher'

import {
  MEMBER_RELATIONS,
  type UserRole,
  UserRoleDeleted,
} from '@/entities/user-role/index.js'
import type {
  DeleteUserRolesInput,
  DeleteUserRolesOptions,
} from '@/use-cases/user-role/delete-user-roles/delete-user-roles.types.js'

// Takes every role from a person, as long as the team keeps an operator.
@Injectable()
export class DeleteUserRolesUseCase {
  constructor(
    @InjectRepository('iam_user_role')
    private readonly userRoleRepository: Repository<'iam_user_role'>,
    @Inject(PublisherService)
    private readonly publisherService: PublisherService,
  ) {}

  @Transactional()
  async execute(
    input: DeleteUserRolesInput,
    options: DeleteUserRolesOptions,
  ): Promise<UserRole[]> {
    // Two operators leaving at once would each count the other as the one who stays.
    await this.userRoleRepository.findMany({
      columns: {
        user_role_id: true,
      },
      lock: 'update',
      reader: options.reader,
      where: (_fields, { related }) =>
        related.role.some((_role, { related }) =>
          related.user_roles.some((userRole, { and, eq }) =>
            and(eq(userRole.user_id, input.user_id), eq(userRole.audience, 'platform')),
          ),
        ),
    })

    const userRoles = await this.userRoleRepository.findMany({
      reader: options.reader,
      where: (fields, { and, eq }) =>
        and(eq(fields.user_id, input.user_id), eq(fields.audience, 'platform')),
      with: MEMBER_RELATIONS,
    })

    for (const userRole of userRoles) {
      userRole.checkIfCanRemove(userRole.role, true)
    }

    const userRolesDeleted = await this.userRoleRepository.softDeleteMany({
      reader: options.reader,
      where: (fields, { eq }) => eq(fields.user_id, input.user_id),
    })

    for (const userRole of userRolesDeleted) {
      this.publisherService.publish(UserRoleDeleted, {
        ...userRole,
        identifier: eventIdentifier(userRole.user_role_id, userRole.updated_at),
      })
    }

    return userRolesDeleted
  }
}
