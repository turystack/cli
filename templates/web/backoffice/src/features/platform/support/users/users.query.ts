import {
  // turystack:if email
  BooleanSchema,
  // turystack:end
  IdsSchema,
  PaginationSchema,
  SearchSchema,
  SortSchema,
} from '@turystack/query-dsl'

export const userListQuery = {
  // turystack:if email
  email_verified: BooleanSchema,
  // turystack:end
  organization_id: IdsSchema({
    prefix: 'org',
  }),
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

export const userMembershipListQuery = {
  pagination: PaginationSchema({
    maxLimit: 50,
  }),
  sort: SortSchema(
    [
      'created_at',
      'status',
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
