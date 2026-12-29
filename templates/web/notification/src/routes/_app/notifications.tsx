// turystack:file-if notice_in_app
import { createFileRoute } from '@tanstack/react-router'

import {
  ApplicationPage,
  type ListSearch,
  notificationListQuery,
  readListSearch,
} from '__SCOPE__/web-ui'

import { NotificationInbox } from '@/features/notification/components/notification-inbox/notification-inbox'

export const Route = createFileRoute('/_app/notifications')({
  component: NotificationsRoute,
  validateSearch: (raw: Record<string, unknown>): ListSearch =>
    readListSearch(notificationListQuery, raw),
})

function NotificationsRoute() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()

  function handleSearchChange(next: ListSearch) {
    void navigate({
      search: next,
    })
  }

  return (
    <ApplicationPage>
      <NotificationInbox
        onSearchChange={handleSearchChange}
        search={search}
      />
    </ApplicationPage>
  )
}
