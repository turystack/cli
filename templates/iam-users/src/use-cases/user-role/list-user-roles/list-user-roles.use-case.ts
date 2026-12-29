import { Injectable } from '@nestjs/common'

import { InjectRepository, type Repository } from '@turystack/nestjs-database'
import { searchCondition } from '@turystack/nestjs-database/postgresql'

import { MEMBER_RELATIONS } from '@/entities/user-role/index.js'
import type { ListUserRolesInput, ListUserRolesOptions } from '@/use-cases/user-role/list-user-roles/list-user-roles.types.js'

const COLUMN = {
  created_at: 'created_at',
} as const

@Injectable()
export class ListUserRolesUseCase {
  constructor(
    @InjectRepository('iam_user_role')
    private readonly userRoleRepository: Repository<'iam_user_role'>,
  ) {}

  async execute({ actor, query }: ListUserRolesInput, options: ListUserRolesOptions) {
    const search = query.search
    const page = await this.userRoleRepository.findPage({ reader: options.reader,
      filter: {
        role_id: query.role_id,
      },
      pagination: query.pagination,
      sort: query.sort.map((term) => ({
        ...term,
        field: COLUMN[term.field],
      })),
      where: search
        ? (fields, { and, eq, related }) =>
            and(
              eq(fields.audience, 'platform'),
              // Who was removed is still listed, so they are still found.
              related.user.some((user) => searchCondition(user, search), {
                withDeleted: true,
              }),
            )
        : {
            audience: 'platform',
          },
      with: MEMBER_RELATIONS,
    })

    return {
      ...page,
      data: page.data.map((held) => held.describe(held, actor)),
    }
  }
}
