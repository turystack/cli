// turystack:file-if notice_in_app
import { useState } from 'react'

import { NotificationCenter } from '@turystack/react-ui'

import {
  ALERT_READ,
  permittedOutcomeOf,
  quietly,
  useKeptDataOutcome,
  usePageOffer,
  usePermissionReason,
} from '__SCOPE__/web-ui'

import { useCountNotifications } from '@/~sdk/notification/count-notifications'
import { useListNotifications } from '@/~sdk/notification/list-notifications'
import { useNotificationActions } from '@/features/notification/hooks/use-notification-actions/use-notification-actions'
import { useNotificationItem } from '@/features/notification/hooks/use-notification-item/use-notification-item'
import { PAGE_PERMISSIONS } from '@/support/page-permissions/page-permissions.constants'

const EVERY_NOTICE = '/notifications'
const LATEST = 5

export function NotificationBell() {
  const [open, setOpen] = useState(false)
  const itemOf = useNotificationItem()
  const { markAllRead, markRead } = useNotificationActions()
  const offersPage = usePageOffer(PAGE_PERMISSIONS)
  const read = usePermissionReason([
    '__AUDIENCE__:notification.read',
  ])
  const options = {
    ...ALERT_READ,
    enabled: read.enabled,
  }
  const { data: counts } = useCountNotifications(undefined, options)
  const query = useListNotifications(
    {
      limit: LATEST,
    },
    options,
  )
  const outcome = permittedOutcomeOf(
    read,
    quietly(
      useKeptDataOutcome({
        query,
        select: (page) => page.data.map(itemOf),
      }),
    ),
  )

  return (
    <NotificationCenter
      counts={{
        all: counts?.total,
        unread: counts?.unread,
      }}
      limit={LATEST}
      onItemClick={markRead}
      onMarkAllRead={markAllRead}
      onOpenChange={setOpen}
      open={open}
      outcome={outcome}
      viewAll={
        offersPage(EVERY_NOTICE)
          ? {
              href: EVERY_NOTICE,
            }
          : undefined
      }
    />
  )
}
