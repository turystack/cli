import {
  DateRangeSchema,
  ListSchema,
  PaginationSchema,
  SearchSchema,
  SortSchema,
} from '@turystack/query-dsl'

import { HISTORY_ACTIONS } from '__SCOPE__/web-ui'

export const historyListQuery = {
  action: ListSchema(HISTORY_ACTIONS),
  occurred_at: DateRangeSchema,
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
      'occurred_at',
    ],
    {
      default: [
        {
          direction: 'desc',
          field: 'occurred_at',
        },
      ],
    },
  ),
}
