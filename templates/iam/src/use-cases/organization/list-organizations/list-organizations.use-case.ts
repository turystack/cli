// turystack:file-if company
import { Injectable } from '@nestjs/common'

import {
  InjectRepository,
  type Repository,
  type RepositoryWith,
} from '@turystack/nestjs-database'

import type {
  ListOrganizationsInput,
  ListOwnOrganizationsInput,
  ListPlatformOrganizationsInput, ListOrganizationsOptions,
} from '@/use-cases/organization/list-organizations/list-organizations.types.js'

const COLUMN = {
  created_at: 'created_at',
  name: 'name',
  slug: 'slug',
  status: 'status',
} as const

type OrganizationRepository = Repository<'iam_organization'>

async function own(
  organizationRepository: OrganizationRepository,
  input: ListOwnOrganizationsInput,
  options: ListOrganizationsOptions,
) {
  const { kind, query } = input
  const relations = {
    memberships: {
      orderBy: (fields, { asc }) => asc(fields.created_at),
      where: (fields, { and, eq }) =>
        and(eq(fields.user_id, input.member_id), eq(fields.status, 'active')),
      with: {
        role: {
          columns: {
            key: true,
            name: true,
            role_id: true,
          },
        },
      },
    },
  } as const satisfies RepositoryWith<'iam_organization'>
  const page = await organizationRepository.findPage({
    pagination: query.pagination,
    reader: options.reader,
    search: query.search && {
      ...query.search,
      fields: query.search.fields.map((field) => COLUMN[field]),
    },
    sort: query.sort.map((term) => ({
      ...term,
      field: COLUMN[term.field],
    })),
    // A client that serves no kind of organization lists none.
    where: (fields, { and, eq, never, related }) =>
      kind === null
        ? never()
        : and(
            eq(fields.kind, kind),
            eq(fields.status, 'active'),
            related.memberships.some((membership, { and, eq, related }) =>
              and(
                eq(membership.user_id, input.member_id),
                eq(membership.status, 'active'),
                related.role.some(),
              ),
            ),
          ),
    with: relations,
  })

  // The where keeps only organizations the person holds an active membership in, with a live role.
  return {
    ...page,
    data: page.data.flatMap((organization) => {
// turystack:if workspaces
      const broadest =
        organization.memberships.find((membership) =>
          membership.coversWholeOrganization(),
        ) ?? organization.memberships[0]

      return broadest?.role
// turystack:else
      const [held] = organization.memberships

      return held?.role
// turystack:end
        ? [
            {
              current: organization.organization_id === input.current_organization_id,
              name: organization.name,
              organization_id: organization.organization_id,
// turystack:if workspaces
              role: broadest.role,
              slug: organization.slug,
              workspace_mode: organization.workspace_mode,
// turystack:else
              role: held.role,
              slug: organization.slug,
// turystack:end
            },
          ]
        : []
    }),
  }
}

async function platform(
  organizationRepository: OrganizationRepository,
  { query }: ListPlatformOrganizationsInput,
  options: ListOrganizationsOptions,
) {
    const page = await organizationRepository.findPage({ reader: options.reader,
      filter: {
        kind: query.kind,
        status: query.status,
      },
      pagination: query.pagination,
      search: query.search && {
        ...query.search,
        fields: query.search.fields.map((field) => COLUMN[field]),
      },
      sort: query.sort.map((term) => ({
        ...term,
        field: COLUMN[term.field],
      })),
    })

    return {
      ...page,
      data: page.data.map((organization) => organization.describe()),
    }
  }

type ListOrganizationsResult<TInput> = TInput extends ListOwnOrganizationsInput
  ? ReturnType<typeof own>
  : ReturnType<typeof platform>

@Injectable()
export class ListOrganizationsUseCase {
  constructor(
    @InjectRepository('iam_organization')
    private readonly organizationRepository: Repository<'iam_organization'>,
  ) {}

  // One read, two scopes: what it answers follows from the scope it was given.
  execute<TInput extends ListOrganizationsInput>(
    input: TInput, options: ListOrganizationsOptions,
  ): ListOrganizationsResult<TInput> {
    const ofMember = 'member_id' in input
    const answer = ofMember
      ? own(this.organizationRepository, input as ListOwnOrganizationsInput, options)
      : platform(
          this.organizationRepository,
          input as ListPlatformOrganizationsInput, options)

    return answer as ListOrganizationsResult<TInput>
  }
}
