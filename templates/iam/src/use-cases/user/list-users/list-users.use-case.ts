import { Injectable } from '@nestjs/common'

import {
  InjectRepository,
  type PrefixedId,
  type Repository,
} from '@turystack/nestjs-database'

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

const MEMBERSHIP_RELATIONS = {
  memberships: {
    columns: {
      membership_id: true,
    },
    with: {
      organization: {
        columns: {
          kind: true,
          name: true,
          organization_id: true,
        },
      },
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

// A person with no organization that matches is what `empty` and `not_in` ask for.
function quantifierOf(
  list: NonNullable<
    ListUsersInput['query']['organization_id' | 'organization_kind']
  >,
) {
  return list.operator === 'empty' || list.operator === 'not_in'
    ? 'none'
    : 'some'
}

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
    const kinds = query.organization_kind
    const organizations = query.organization_id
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
          kinds &&
            related.memberships[quantifierOf(kinds)]((_membership, { related }) =>
              related.organization.some((organization, { inArray }) =>
                'values' in kinds
                  ? inArray(organization.kind, kinds.values)
                  : undefined,
              ),
            ),
          organizations &&
            related.memberships[quantifierOf(organizations)](
              (membership, { and, inArray, related }) =>
                and(
                  'values' in organizations
                    ? inArray(
                        membership.organization_id,
                        organizations.values as PrefixedId<'org'>[],
                      )
                    : undefined,
                  related.organization.some(),
                ),
            ),
        ),
      with: MEMBERSHIP_RELATIONS,
    })

    return {
      ...page,
      data: page.data.map((user) => ({
        ...user.describe(),
        memberships: user.memberships.flatMap((membership) => {
          const { organization, role } = membership
          const listed =
            kinds !== undefined && 'values' in kinds ? kinds : undefined
          const named = listed?.values.includes(organization?.kind ?? 'customer')
          const ofKindAsked =
            listed === undefined || (listed.operator === 'in') === named
          const shown = organization !== null && role !== null && ofKindAsked

          return shown
            ? [
                {
                  membership_id: membership.membership_id,
                  organization,
                  role,
                },
              ]
            : []
        }),
      })),
    }
  }
}
