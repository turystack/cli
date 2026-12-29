import {
  IdsSchema,
  PaginationSchema,
  SearchSchema,
  SortSchema,
} from '@turystack/query-dsl'

import type { ListSearch } from '__SCOPE__/web-ui'

import type { PENDING_TAB } from './members.constants'

export const memberListQuery = {
  pagination: PaginationSchema({
    maxLimit: 50,
  }),
  role_id: IdsSchema({
    prefix: 'rol',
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
      // turystack:if company
      'status',
      // turystack:end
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

export type MembersTab = typeof PENDING_TAB | undefined

export type MembersSearch = ListSearch & {
  invitation?: string
  member?: string
  tab?: MembersTab
}

