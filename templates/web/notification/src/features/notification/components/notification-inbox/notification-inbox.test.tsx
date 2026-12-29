// turystack:file-if notice_in_app
import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { useComponentMessages } from '@turystack/react-i18n'
import {
  apiFailure,
  renderHookWithProviders,
  renderWithProviders,
} from '@turystack/react-testing'
import { Page, type PermissionId } from '@turystack/react-ui'

import { ALERT_READ } from '__SCOPE__/web-ui'
import { answerWith } from '__SCOPE__/web-ui/testing'

import { countNotifications } from '@/~sdk/notification/count-notifications'
import { listNotifications } from '@/~sdk/notification/list-notifications'
import { markAllNotificationsRead } from '@/~sdk/notification/mark-all-notifications-read'
import { markNotificationRead } from '@/~sdk/notification/mark-notification-read'
import { markNotificationUnread } from '@/~sdk/notification/mark-notification-unread'
import messages from '@/i18n/__BASE_LOCALE__/index'
import {
  makeNotification,
  notificationPageOf,
} from '@/support/test/fixtures/notification'

import { NotificationInbox } from './notification-inbox'

const allRead = vi.fn()
const count = vi.fn()
const list = vi.fn()
const read = vi.fn()
const unread = vi.fn()

answerWith(markAllNotificationsRead, allRead)
answerWith(countNotifications, count)
answerWith(listNotifications, list)
answerWith(markNotificationRead, read)
answerWith(markNotificationUnread, unread)

const copy = messages.notification
const { title } = copy.topics.iam.new_sign_in
const NOTICE = {
  notification_id: makeNotification().notification_id,
}

const EVERY_ACTION: PermissionId[] = [
  '__AUDIENCE__:notification.read',
  '__AUDIENCE__:notification.mark_all_read',
  '__AUDIENCE__:notification.mark_read',
  '__AUDIENCE__:notification.mark_unread',
]

function mount(search = {}, permissions = EVERY_ACTION) {
  const onSearchChange = vi.fn()
  const { container } = renderWithProviders(
    <Page>
      <NotificationInbox
        onSearchChange={onSearchChange}
        search={search}
      />
    </Page>,
    {
      permissions,
    },
  )

  return {
    container,
    onSearchChange,
    user: userEvent.setup(),
  }
}

function labels() {
  return renderHookWithProviders(() => useComponentMessages()).result.current
}

function retry() {
  return screen.queryByRole('button', {
    name: messages.app.actions.tryAgain,
  })
}

async function openOptions(user: ReturnType<typeof userEvent.setup>) {
  await user.click(
    await screen.findByRole('button', {
      name: messages.app.actions.optionsOf.replace('{name}', title),
    }),
  )
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  allRead.mockResolvedValue({
    total: 1,
    unread: 0,
  })
  count.mockResolvedValue({
    total: 1,
    unread: 1,
  })
  list.mockReset().mockResolvedValue(
    notificationPageOf([
      makeNotification(),
    ]),
  )
  read.mockResolvedValue(makeNotification())
  unread.mockResolvedValue(makeNotification())
})

describe('the outcomes of the notices read @five-outcomes', () => {
  it('pending: offers no retry yet', () => {
    list.mockReturnValue(new Promise(() => undefined))

    mount()

    expect(retry()).toBeNull()
  })

  it('empty: says nothing happened yet, or that everything is read', async () => {
    list.mockResolvedValue(notificationPageOf([]))

    mount()

    expect(await screen.findByText(copy.empty)).toBeDefined()

    mount({
      unread_only: 'true',
    })

    expect(await screen.findByText(copy.emptyUnread)).toBeDefined()
  })

  it('error: the refusal in its words, with a retry', async () => {
    list.mockRejectedValue(
      apiFailure(503, 'SERVICE_UNAVAILABLE', 'Service Unavailable'),
    )

    mount()

    expect(
      await screen.findByText(messages.app.errors.service_unavailable),
    ).toBeDefined()
    expect(retry()).not.toBeNull()
  })

  it('denied: the reason, with no retry @denial-visible', async () => {
    list.mockRejectedValue(apiFailure(403, 'access.forbidden', 'Forbidden'))

    mount()

    expect(
      await screen.findByText(messages.access.errors.forbidden),
    ).toBeDefined()
    expect(retry()).toBeNull()
  })

  it('counts and lists nothing without the permission @denial-visible', () => {
    count.mockClear()
    mount({}, [])

    expect(
      screen.getByText(
        messages.iam.permissions.denied.replace(
          '{permission}',
          messages.iam.shippedPermissions.__AUDIENCE__.notification.read.title,
        ),
      ),
    ).toBeDefined()
    expect(count).not.toHaveBeenCalled()
    expect(list).not.toHaveBeenCalled()
  })

  it('success: what happened, and where', async () => {
    mount()

    expect(await screen.findByText(title)).toBeDefined()
    expect(screen.getByText('Chrome on macOS')).toBeDefined()
  })
})

describe('NotificationInbox', () => {
  it('asks for the page and the unread ones of the address', async () => {
    mount({
      page: '2',
      unread_only: 'true',
    })

    await vi.waitFor(() => {
      expect(list).toHaveBeenCalledWith({
        page: '2',
        unread_only: true,
      })
    })
  })

  it('reads again every 30 seconds while it is open', async () => {
    vi.useFakeTimers({
      shouldAdvanceTime: true,
    })
    mount()

    expect(await screen.findByText(title)).toBeDefined()

    list.mockResolvedValue(notificationPageOf([]))
    await act(async () => {
      await vi.advanceTimersByTimeAsync(ALERT_READ.refetchInterval)
    })

    expect(await screen.findByText(copy.empty)).toBeDefined()
  })

  it('writes the unread filter into the address, from the first page', async () => {
    const { onSearchChange, user } = mount({
      page: '2',
    })

    await user.click(
      screen.getByRole('radio', {
        name: new RegExp(labels().notifications.statusUnread, 'u'),
      }),
    )

    expect(onSearchChange).toHaveBeenCalledWith({
      page: undefined,
      unread_only: 'true',
    })
  })

  it('hands the next page up, to be written into the address', async () => {
    list.mockResolvedValue(
      notificationPageOf(
        Array.from(
          {
            length: 10,
          },
          (_, index) =>
            makeNotification({
              notification_id: `ntf_${index}`,
            }),
        ),
        2,
      ),
    )

    const { onSearchChange, user } = mount()

    await user.click(
      await screen.findByRole('button', {
        name: labels().pagination.next,
      }),
    )

    expect(onSearchChange).toHaveBeenCalledWith({
      page: '2',
    })
  })

  it('marks one read from its row and from its menu', async () => {
    const { user } = mount()

    await user.click(await screen.findByText(title))
    await openOptions(user)
    await user.click(
      await screen.findByRole('menuitem', {
        name: copy.markRead,
      }),
    )

    await vi.waitFor(() => {
      expect(read.mock.calls).toEqual([
        [
          NOTICE,
        ],
        [
          NOTICE,
        ],
      ])
    })
  })

  it('marks one unread from its menu', async () => {
    list.mockResolvedValue(
      notificationPageOf([
        makeNotification({
          read_at: '2026-09-07T10:00:00.000Z',
        }),
      ]),
    )

    const { user } = mount()

    await openOptions(user)
    await user.click(
      await screen.findByRole('menuitem', {
        name: copy.markUnread,
      }),
    )

    await vi.waitFor(() => {
      expect(unread).toHaveBeenCalledWith(NOTICE)
    })
  })

  it('marks them all read, and is inert once nothing is unread', async () => {
    const { user } = mount()

    await screen.findByText(title)
    await user.click(
      screen.getByRole('button', {
        name: copy.markAllRead,
      }),
    )
    await vi.waitFor(() => {
      expect(allRead).toHaveBeenCalledTimes(1)
    })

    count.mockResolvedValue({
      total: 1,
      unread: 0,
    })
    mount()

    await vi.waitFor(() => {
      expect(
        screen
          .getAllByRole('button', {
            name: copy.markAllRead,
          })
          .at(-1)
          ?.getAttribute('aria-disabled'),
      ).toBe('true')
    })
  })

  it('has no accessibility violations @axe-clean', async () => {
    const { container } = mount()

    await screen.findByText(title)

    expect(await axe(container)).toHaveNoViolations()
  })

  it('keeps "mark all as read" on screen, inert, for a person without the permission @denial-visible', async () => {
    mount({}, [])

    const button = await screen.findByRole('button', {
      name: copy.markAllRead,
    })

    expect(button.getAttribute('aria-disabled')).toBe('true')
  })
})
