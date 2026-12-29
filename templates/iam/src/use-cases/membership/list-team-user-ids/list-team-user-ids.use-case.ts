// turystack:file-if company
import { Injectable } from '@nestjs/common'

import { InjectRepository, type Repository } from '@turystack/nestjs-database'
// turystack:if workspaces
import { unique } from '@turystack/utils'
// turystack:end

import type { Membership } from '@/entities/membership/index.js'
import { Role } from '@/entities/role/index.js'
import type { ListTeamUserIdsInput, ListTeamUserIdsOptions } from '@/use-cases/membership/list-team-user-ids/list-team-user-ids.types.js'

// turystack:if workspaces
// Who works in the organization or in the workspace, by an active link, each person once; with a permission, only who holds it by that link's role.
// turystack:else
// Who works in the organization, by an active link; with a permission, only who holds it by that link's role.
// turystack:end
@Injectable()
export class ListTeamUserIdsUseCase {
  constructor(
    @InjectRepository('iam_membership')
    private readonly membershipRepository: Repository<'iam_membership'>,
  ) {}

  async execute(
    input: ListTeamUserIdsInput, options: ListTeamUserIdsOptions,
  ): Promise<Membership['user_id'][]> {
    const { permission } = input
    const memberships = await this.membershipRepository.findMany({ reader: options.reader,
      columns: {
        user_id: true,
      },
      where: (fields, { and, eq }) =>
        and(
// turystack:if workspaces
          'workspace_id' in input
            ? eq(fields.workspace_id, input.workspace_id)
            : eq(fields.organization_id, input.organization_id),
// turystack:else
          eq(fields.organization_id, input.organization_id),
// turystack:end
          eq(fields.status, 'active'),
        ),
      with: {
        role: {
          columns: {
            role_id: true,
          },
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
      },
    })
    const team = memberships.filter((membership) => {
      const keys = Role.keysOf(membership.role?.role_permissions ?? [])

      const holds = keys.includes(permission ?? '')

      return permission === null || holds
    })

// turystack:if workspaces
    return unique(team.map((membership) => membership.user_id))
// turystack:else
    return team.map((membership) => membership.user_id)
// turystack:end
  }
}
