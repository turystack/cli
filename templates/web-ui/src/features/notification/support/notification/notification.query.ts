// turystack:file-if notice_in_app
import { BooleanSchema, PaginationSchema } from '@turystack/query-dsl'

/** The address of a person's notices: the page, and whether only the unread ones show. */
export const notificationListQuery = {
  pagination: PaginationSchema({
    maxLimit: 50,
  }),
  unread_only: BooleanSchema,
}
