import {
  // turystack:if email
  BooleanSchema,
  // turystack:end
  ListSchema,
  PaginationSchema,
  SearchSchema,
  SortSchema,
} from '@turystack/query-dsl'
// turystack:if customer_by_team

import type { ListSearch } from '__SCOPE__/web-ui'
// turystack:end

export const userListQuery = {
  audience: ListSchema([
    'customer',
    'platform',
  ]),
  // turystack:if email
  email_verified: BooleanSchema,
  // turystack:end
  pagination: PaginationSchema({
    maxLimit: 50,
  }),
  search: SearchSchema({
    fields: [
      'name',
      '__PRIMARY_CONTACT__',
    ],
  }),
  sort: SortSchema(
    [
      'created_at',
      'name',
      '__PRIMARY_CONTACT__',
      'last_signed_in_at',
    ],
    {
      default: [
        {
          direction: 'desc',
          field: 'created_at',
        },
      ],
    },
  ),
}
// turystack:if customer_by_team

export type UsersSearch = ListSearch & {
  user?: string
}
// turystack:end
