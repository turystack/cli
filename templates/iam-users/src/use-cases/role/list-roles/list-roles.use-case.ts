import { Injectable } from '@nestjs/common'

import { InjectRepository, type Repository } from '@turystack/nestjs-database'

import { ROLE_RELATIONS } from '@/entities/role/index.js'
import type { ListRolesInput, ListRolesOptions } from '@/use-cases/role/list-roles/list-roles.types.js'

const COLUMN = {
  created_at: 'created_at',
  name: 'name',
} as const

@Injectable()
export class ListRolesUseCase {
  constructor(
    @InjectRepository('iam_role')
    private readonly roleRepository: Repository<'iam_role'>,
  ) {}

  async execute({ actor, query }: ListRolesInput, options: ListRolesOptions) {
    const page = await this.roleRepository.findPage({ reader: options.reader,
      filter: {
        audience: query.audience,
      },
      pagination: query.pagination,
      search: query.search && {
        ...query.search,
        fields: query.search.fields.map((field) => COLUMN[field]),
// turystack:if !localized_content
        matchingValues: {
          key: query.search_key?.operator === 'in' ? query.search_key.values : [],
        },
// turystack:end
      },
      sort: query.sort.map((term) => ({
        ...term,
        field: COLUMN[term.field],
      })),
      with: ROLE_RELATIONS,
    })

    return {
      ...page,
      data: page.data.map((role) => role.describe(role, actor)),
    }
  }
}
