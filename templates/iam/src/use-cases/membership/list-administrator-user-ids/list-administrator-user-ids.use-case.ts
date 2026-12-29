// turystack:file-if company
import { Injectable } from '@nestjs/common'

import { InjectRepository, type Repository } from '@turystack/nestjs-database'
// turystack:if workspaces
import { unique } from '@turystack/utils'
// turystack:end

import { Membership } from '@/entities/membership/index.js'
import type { ListAdministratorUserIdsInput, ListAdministratorUserIdsOptions } from '@/use-cases/membership/list-administrator-user-ids/list-administrator-user-ids.types.js'

// Who answers for the organization, by the role and never by its keys: who a mandatory notice nobody else would get goes to.
@Injectable()
export class ListAdministratorUserIdsUseCase {
  constructor(
    @InjectRepository('iam_membership')
    private readonly membershipRepository: Repository<'iam_membership'>,
  ) {}

  async execute(
    input: ListAdministratorUserIdsInput, options: ListAdministratorUserIdsOptions,
  ): Promise<Membership['user_id'][]> {
    const memberships = await this.membershipRepository.findMany({ reader: options.reader,
      columns: {
        user_id: true,
      },
      where: (fields, { and, eq }) =>
        and(
// turystack:if workspaces
          'organization_id' in input
            ? eq(fields.organization_id, input.organization_id)
            : eq(fields.workspace_id, input.workspace_id),
// turystack:else
          eq(fields.organization_id, input.organization_id),
// turystack:end
          eq(fields.status, 'active'),
        ),
      with: {
        role: {
          columns: {
            key: true,
            organization_id: true,
          },
        },
      },
    })
    const administrators = memberships.filter((membership) =>
      Membership.holdsAdministration(membership.role),
    )

// turystack:if workspaces
    return unique(administrators.map((membership) => membership.user_id))
// turystack:else
    return administrators.map((membership) => membership.user_id)
// turystack:end
  }
}
