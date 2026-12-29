// turystack:file-if company
import { Injectable } from '@nestjs/common'

import { InjectRepository, type Repository } from '@turystack/nestjs-database'
import { searchCondition } from '@turystack/nestjs-database/postgresql'

import { MEMBER_RELATIONS } from '@/entities/membership/index.js'
import type {
  ListMembershipsInput,
  ListOrganizationMembershipsInput,
  ListUserMembershipsInput, ListMembershipsOptions,
} from '@/use-cases/membership/list-memberships/list-memberships.types.js'

const COLUMN = {
  created_at: 'created_at',
  status: 'status',
} as const

type MembershipRepository = Repository<'iam_membership'>

async function ofOrganization(
  membershipRepository: MembershipRepository,
  input: ListOrganizationMembershipsInput,
  options: ListMembershipsOptions,
) {
  const search = input.query.search
  const page = await membershipRepository.findPage({ reader: options.reader,
    filter: {
      role_id: input.query.role_id,
      status: input.query.status,
    },
    pagination: input.query.pagination,
    sort: input.query.sort.map((term) => ({
      ...term,
      field: COLUMN[term.field],
    })),
    where: search
      ? (fields, { and, eq, related }) =>
          and(
            eq(fields.organization_id, input.organization_id),
            // The membership of a removed person is still listed, so it is still found.
            related.user.some((user) => searchCondition(user, search), {
              withDeleted: true,
            }),
          )
      : {
          organization_id: input.organization_id,
        },
    with: MEMBER_RELATIONS,
  })

  return {
    ...page,
    data: page.data.map((held) => held.describe(held, input.actor)),
  }
}

async function ofUser(
  membershipRepository: MembershipRepository,
  input: ListUserMembershipsInput,
  options: ListMembershipsOptions,
) {
  const page = await membershipRepository.findPage({
    pagination: input.query.pagination,
    reader: options.reader,
    sort: input.query.sort.map((term) => ({
      ...term,
      field: COLUMN[term.field],
    })),
    where: (fields, { and, eq, related }) =>
      and(
        eq(fields.user_id, input.user_id),
        related.organization.some(),
        related.role.some(),
      ),
    with: {
      organization: {
        columns: {
          kind: true,
          name: true,
          organization_id: true,
          slug: true,
        },
      },
      role: {
        columns: {
          key: true,
          name: true,
          role_id: true,
        },
      },
// turystack:if workspaces
      workspace: {
        columns: {
          name: true,
          workspace_id: true,
        },
      },
// turystack:end
    },
  })

  // The where keeps only memberships whose organization and role are live.
  return {
    ...page,
    data: page.data.flatMap((held) =>
      held.organization && held.role
        ? [
            {
              created_at: held.created_at,
              membership_id: held.membership_id,
              organization: held.organization,
              role: held.role,
              status: held.status,
// turystack:if workspaces
              workspace: held.workspace,
// turystack:end
            },
          ]
        : [],
    ),
  }
}

type ListMembershipsResult<TInput> =
  TInput extends ListOrganizationMembershipsInput
    ? ReturnType<typeof ofOrganization>
    : ReturnType<typeof ofUser>

@Injectable()
export class ListMembershipsUseCase {
  constructor(
    @InjectRepository('iam_membership')
    private readonly membershipRepository: Repository<'iam_membership'>,
  ) {}

  execute<TInput extends ListMembershipsInput>(
    input: TInput, options: ListMembershipsOptions,
  ): ListMembershipsResult<TInput> {
    const organizationMembers = 'organization_id' in input
    const answer = organizationMembers
      ? ofOrganization(
          this.membershipRepository,
          input as ListOrganizationMembershipsInput, options)
      : ofUser(this.membershipRepository, input as ListUserMembershipsInput, options)

    return answer as ListMembershipsResult<TInput>
  }
}
