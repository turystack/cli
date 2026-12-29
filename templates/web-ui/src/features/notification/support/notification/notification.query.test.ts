// turystack:file-if notice_in_app
import { describe, expect, it } from 'vitest'

import { notificationListQuery } from '@/features/notification/support/notification/notification.query.js'
import { readListSearch } from '@/support/list-search/list-search.js'

describe('notificationListQuery', () => {
  it('reads the page and the unread ones, and drops what it does not know', () => {
    expect(
      readListSearch(notificationListQuery, {
        page: '2',
        topic: 'iam.new_sign_in',
        unread_only: 'true',
      }),
    ).toEqual({
      page: '2',
      unread_only: 'true',
    })
  })
})
