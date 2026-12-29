import {
  ListSchema,
  PaginationSchema,
  SearchSchema,
  SortSchema,
} from '@turystack/query-dsl'

import type { ListSearch } from '__SCOPE__/web-ui'

import type { EDIT_ROLE } from '@/features/roles/support/roles/roles.constants'

export const roleListQuery = {
  kind: ListSchema([
    'environment',
    'organization',
  ]),
  pagination: PaginationSchema({
    maxLimit: 50,
  }),
  search: SearchSchema({
    fields: [
      'name',
    ],
  }),
  sort: SortSchema(
    [
      'name',
      'created_at',
    ],
    {
      default: [
        {
          direction: 'asc',
          field: 'created_at',
        },
      ],
    },
  ),
}

export type RolesSearch = ListSearch & {
  mode?: typeof EDIT_ROLE
  role?: string
}

