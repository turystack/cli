import { Injectable } from '@nestjs/common'

import { InjectRepository, type Repository } from '@turystack/nestjs-database'

import { ROLE_RELATIONS } from '@/entities/role/index.js'
import type {
  ListOrganizationRolesInput,
  ListPlatformRolesInput,
  ListRolesInput, ListRolesOptions,
} from '@/use-cases/role/list-roles/list-roles.types.js'

const COLUMN = {
  created_at: 'created_at',
  name: 'name',
} as const

type RoleRepository = Repository<'iam_role'>

function searchOf(query: ListRolesInput['query']) {
  return (
    query.search && {
      ...query.search,
      fields: query.search.fields.map((field) => COLUMN[field]),
// turystack:if !localized_content
      matchingValues: {
        key: query.search_key?.operator === 'in' ? query.search_key.values : [],
      },
// turystack:end
    }
  )
}

function sortOf(query: ListRolesInput['query']) {
  return query.sort.map((term) => ({
    ...term,
    field: COLUMN[term.field],
  }))
}

async function ofOrganization(
  roleRepository: RoleRepository,
  input: ListOrganizationRolesInput,
  options: ListRolesOptions,
) {
  const page = await roleRepository.findPage({ reader: options.reader,
    filter: {
      kind: input.query.kind,
    },
    pagination: input.query.pagination,
    search: searchOf(input.query),
    sort: sortOf(input.query),
    where: (fields, { and, eq, isNull, or }) =>
      or(
        and(isNull(fields.organization_id), eq(fields.kind, 'environment')),
        eq(fields.organization_id, input.organization_id),
      ),
    with: ROLE_RELATIONS,
  })

  return {
    ...page,
    data: page.data.map((role) => role.describe(role, input.actor)),
  }
}

async function ofPlatform(
  roleRepository: RoleRepository,
  { actor, query }: ListPlatformRolesInput,
  options: ListRolesOptions,
) {
  const page = await roleRepository.findPage({ reader: options.reader,
    filter: {
      kind: query.kind,
      organization_id: query.organization_id,
    },
    pagination: query.pagination,
    search: searchOf(query),
    sort: sortOf(query),
    with: {
      ...ROLE_RELATIONS,
      organization: {
        columns: {
          name: true,
          organization_id: true,
        },
      },
    },
  })

  return {
    ...page,
    data: page.data.map((role) => role.describe(role, actor, 'platform')),
  }
}

type ListRolesResult<TInput> = TInput extends ListOrganizationRolesInput
  ? ReturnType<typeof ofOrganization>
  : ReturnType<typeof ofPlatform>

@Injectable()
export class ListRolesUseCase {
  constructor(
    @InjectRepository('iam_role')
    private readonly roleRepository: Repository<'iam_role'>,
  ) {}

  execute<TInput extends ListRolesInput>(input: TInput, options: ListRolesOptions): ListRolesResult<TInput> {
    const answer =
      input.organization_id === undefined
        ? ofPlatform(this.roleRepository, input as ListPlatformRolesInput, options)
        : ofOrganization(
            this.roleRepository,
            input as ListOrganizationRolesInput, options)

    return answer as ListRolesResult<TInput>
  }
}
