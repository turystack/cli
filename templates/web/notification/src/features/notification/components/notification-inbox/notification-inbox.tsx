// turystack:file-if notice_in_app
import { useTranslations } from 'use-intl'

import {
  BellIcon,
  CheckCheckIcon,
  CheckIcon,
  MailIcon,
} from '@turystack/react-icons'
import {
  ActionMenu,
  Button,
  EmptyState,
  Flex,
  Loaded,
  NotificationFilter,
  type NotificationFilterStatus,
  type NotificationItem,
  NotificationList,
  Pagination,
} from '@turystack/react-ui'

import {
  ALERT_READ,
  ApplicationList,
  ApplicationPageHeader,
  ApplicationProtectedSection,
  ApplicationReadFailure,
  changedSearch,
  type ListPagination,
  type NotificationSearchControl,
  notificationListQuery,
  pagerOf,
  pageSizesOf,
  quietly,
  useKeptDataOutcome,
  usePermissionReason,
} from '__SCOPE__/web-ui'

import { useCountNotifications } from '@/~sdk/notification/count-notifications'
import { useListNotifications } from '@/~sdk/notification/list-notifications'
import { useNotificationActions } from '@/features/notification/hooks/use-notification-actions/use-notification-actions'
import { useNotificationItem } from '@/features/notification/hooks/use-notification-item/use-notification-item'

export function NotificationInbox({
  onSearchChange,
  search,
}: NotificationSearchControl) {
  const t = useTranslations('notification')
  const tApp = useTranslations('app.actions')
  const itemOf = useNotificationItem()
  const { markAllRead, markRead, markUnread } = useNotificationActions()
  const listRead = usePermissionReason([
    '__AUDIENCE__:notification.read',
  ])
  const allRead = usePermissionReason([
    '__AUDIENCE__:notification.mark_all_read',
  ])
  const read = usePermissionReason([
    '__AUDIENCE__:notification.mark_read',
  ])
  const unread = usePermissionReason([
    '__AUDIENCE__:notification.mark_unread',
  ])
  const { data: counts } = useCountNotifications(undefined, {
    enabled: listRead.enabled,
  })
  const unreadOnly = search.unread_only === 'true'
  const query = useListNotifications(
    {
      limit: search.limit,
      page: search.page,
      unread_only: unreadOnly ? true : undefined,
    },
    {
      ...ALERT_READ,
      enabled: listRead.enabled,
    },
  )
  const outcome = quietly(
    useKeptDataOutcome({
      query,
      select: (page) => page.data.map(itemOf),
    }),
  )

  function handleStatus(status: NotificationFilterStatus) {
    onSearchChange({
      ...search,
      page: undefined,
      unread_only: status === 'unread' ? 'true' : undefined,
    })
  }

  function handlePage(pagination: ListPagination) {
    onSearchChange(
      changedSearch(notificationListQuery, search, {
        pagination,
      }),
    )
  }

  function renderActions(item: NotificationItem) {
    return (
      <ActionMenu
        actions={[
          item.read
            ? {
                disabledReason: unread.reason,
                id: 'unread',
                label: t('markUnread'),
                leftSection: <MailIcon size={16} />,
                onSelect: () => markUnread(item),
              }
            : {
                disabledReason: read.reason,
                id: 'read',
                label: t('markRead'),
                leftSection: <CheckIcon size={16} />,
                onSelect: () => markRead(item),
              },
        ]}
        ariaLabel={tApp('optionsOf', {
          name: String(item.title),
        })}
      />
    )
  }

  return (
    <>
      <ApplicationPageHeader
        action={
          <Button
            disabledReason={
              allRead.reason ??
              (counts?.unread === 0 ? t('nothingUnread') : undefined)
            }
            leftSection={<CheckCheckIcon size={16} />}
            onClick={markAllRead}
            variant="outline"
          >
            {t('markAllRead')}
          </Button>
        }
        description={t('description')}
        icon={<BellIcon size={16} />}
        title={t('title')}
      />
      <ApplicationProtectedSection
        permissionIds={[
          '__AUDIENCE__:notification.read',
        ]}
      >
        <ApplicationList
          toolbar={
            <NotificationFilter
              counts={{
                all: counts?.total,
                unread: counts?.unread,
              }}
              onStatusChange={handleStatus}
              status={unreadOnly ? 'unread' : 'all'}
            />
          }
        >
          <Loaded
            emptySection={
              <EmptyState
                description={t(
                  unreadOnly ? 'emptyUnreadDescription' : 'emptyDescription',
                )}
                headingLevel={2}
                icon={<BellIcon />}
                title={t(unreadOnly ? 'emptyUnread' : 'empty')}
              />
            }
            errorSection={
              outcome.status === 'error' ? (
                <ApplicationReadFailure
                  error={outcome.error}
                  onRetry={outcome.retry}
                />
              ) : undefined
            }
            outcome={outcome}
          >
            {(items) => (
              <Flex
                align="stretch"
                direction="column"
                gap="lg"
              >
                <NotificationList
                  ariaLabel={t('title')}
                  groupBy="day"
                  headingLevel={2}
                  itemActions={renderActions}
                  items={items}
                  onItemClick={read.enabled ? markRead : undefined}
                />
                {query.data ? (
                  <Pagination
                    {...pagerOf(
                      {
                        ...query.data.meta,
                        mode: 'page',
                      },
                      handlePage,
                      pageSizesOf(notificationListQuery),
                    )}
                  />
                ) : null}
              </Flex>
            )}
          </Loaded>
        </ApplicationList>
      </ApplicationProtectedSection>
    </>
  )
}
