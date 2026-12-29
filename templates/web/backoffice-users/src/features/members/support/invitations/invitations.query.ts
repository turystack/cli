import {
  IdsSchema,
  PaginationSchema,
  SearchSchema,
  SortSchema,
  ListSchema,
} from '@turystack/query-dsl'

export const invitationListQuery = {
  pagination: PaginationSchema({
    maxLimit: 50,
  }),
  role_id: IdsSchema({
    prefix: 'rol',
  }),
  search: SearchSchema({
    fields: [
// turystack:if invite_to_email
      'email',
// turystack:end
// turystack:if invite_to_phone
      'phone',
// turystack:end
    ],
  }),
  sort: SortSchema(
    [
      'created_at',
// turystack:if invite_to_email
      'email',
// turystack:end
      'expires_at',
// turystack:if invite_to_phone
      'phone',
// turystack:end
      'status',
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
  status: ListSchema([
    'pending',
    'accepted',
    'revoked',
    'expired',
  ]),
}
