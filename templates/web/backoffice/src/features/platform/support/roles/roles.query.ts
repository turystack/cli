import {
  IdsSchema,
  ListSchema,
  PaginationSchema,
  SearchSchema,
  SortSchema,
} from '@turystack/query-dsl'

export const roleListQuery = {
  kind: ListSchema([
    'platform',
    'environment',
    'organization',
  ]),
  organization_id: IdsSchema({
    prefix: 'org',
  }),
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
