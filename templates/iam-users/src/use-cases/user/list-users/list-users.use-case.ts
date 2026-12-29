import { Injectable } from '@nestjs/common'

import { InjectRepository, type Repository } from '@turystack/nestjs-database'

import type { ListUsersInput, ListUsersOptions } from '@/use-cases/user/list-users/list-users.types.js'

const COLUMN = {
  created_at: 'created_at',
// turystack:if email_required
  email: 'email',
// turystack:end
  last_signed_in_at: 'last_signed_in_at',
  name: 'name',
// turystack:if !email_required
  phone: 'phone',
// turystack:end
} as const

const ROLES_HELD = {
  user_roles: {
    columns: {
      audience: true,
    },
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
} as const

@Injectable()
export class ListUsersUseCase {
  constructor(
    @InjectRepository('iam_user')
    private readonly userRepository: Repository<'iam_user'>,
  ) {}

  async execute({ query }: ListUsersInput, options: ListUsersOptions) {
// turystack:if email
    const verified = query.email_verified
// turystack:end
    const audiences = query.audience
    // A person with no role of the audience asked is what `not_in` asks for.
    const quantifier = audiences?.operator === 'not_in' ? 'none' : 'some'
    const page = await this.userRepository.findPage({ reader: options.reader,
      pagination: query.pagination,
      search: query.search && {
        ...query.search,
        fields: query.search.fields.map((field) => COLUMN[field]),
      },
      sort: query.sort.map((term) => ({
        ...term,
        field: COLUMN[term.field],
      })),
// turystack:if email
      where: (fields, { and, isNotNull, isNull, related }) =>
        and(
          verified === undefined
            ? undefined
            : verified
              ? isNotNull(fields.email_verified_at)
              : isNull(fields.email_verified_at),
// turystack:else
      where: (_fields, { and, related }) =>
        and(
// turystack:end
          audiences &&
            related.user_roles[quantifier]((userRole, { inArray }) =>
              'values' in audiences
                ? inArray(userRole.audience, audiences.values)
                : undefined,
            ),
        ),
      with: ROLES_HELD,
    })

    return {
      ...page,
      data: page.data.map((user) => ({
        ...user.describe(),
        roles: user.user_roles.flatMap(({ audience, role }) =>
          role
            ? [
                {
                  audience,
                  key: role.key,
                  name: role.name,
                  role_id: role.role_id,
                },
              ]
            : [],
        ),
      })),
    }
  }
}
