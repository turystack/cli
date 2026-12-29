// turystack:file-if notice_in_app
import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { useComponentMessages } from '@turystack/react-i18n'
import {
  renderHookWithProviders,
  renderWithProviders,
} from '@turystack/react-testing'
import type { PermissionId } from '@turystack/react-ui'

import { ALERT_READ } from '__SCOPE__/web-ui'
import { answerWith } from '__SCOPE__/web-ui/testing'

import { countNotifications } from '@/~sdk/notification/count-notifications'
import { listNotifications } from '@/~sdk/notification/list-notifications'
import { markAllNotificationsRead } from '@/~sdk/notification/mark-all-notifications-read'
import { markNotificationRead } from '@/~sdk/notification/mark-notification-read'
import messages from '@/i18n/__BASE_LOCALE__/index'
import {
  makeNotification,
  notificationPageOf,
} from '@/support/test/fixtures/notification'

import { NotificationBell } from './notification-bell'

const READ: PermissionId[] = [
  '__AUDIENCE__:notification.read',
]

const allRead = vi.fn()
const count = vi.fn()
const list = vi.fn()
const read = vi.fn()

answerWith(markAllNotificationsRead, allRead)
answerWith(countNotifications, count)
answerWith(listNotifications, list)
answerWith(markNotificationRead, read)

const { title } = messages.notification.topics.iam.new_sign_in

function labels() {
  return renderHookWithProviders(() => useComponentMessages()).result.current
    .notifications
}

async function openBell() {
  const user = userEvent.setup()
  const { container } = renderWithProviders(<NotificationBell />, {
    permissions: READ,
  })
  const bell = await screen.findByRole('button', {
    name: labels().trigger(1),
  })

  await user.click(bell)

  return {
    container,
    panel: await screen.findByTestId('notification-center-panel'),
    user,
  }
}

beforeEach(() => {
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
})

describe('NotificationBell', () => {
  it('counts what is unread, and reads again every 30 seconds', async () => {
    vi.useFakeTimers({
      shouldAdvanceTime: true,
    })
    renderWithProviders(<NotificationBell />, {
      permissions: READ,
    })

    expect(
      await screen.findByRole('button', {
        name: labels().trigger(1),
      }),
    ).toBeDefined()

    count.mockResolvedValue({
      total: 2,
      unread: 2,
    })
    list.mockClear()
    await act(async () => {
      await vi.advanceTimersByTimeAsync(ALERT_READ.refetchInterval)
    })

    expect(
      await screen.findByRole('button', {
        name: labels().trigger(2),
      }),
    ).toBeDefined()
    expect(list).toHaveBeenCalled()
  })

  it('shows the latest, with the way to all of them', async () => {
    const { panel } = await openBell()

    expect(await within(panel).findByText(title)).toBeDefined()
    expect(
      within(panel)
        .getByRole('link', {
          name: labels().viewAll,
        })
        .getAttribute('href'),
    ).toBe('/notifications')
  })

  it('marks read the one opened', async () => {
    const { panel, user } = await openBell()

    await user.click(await within(panel).findByText(title))

    await vi.waitFor(() => {
      expect(read).toHaveBeenCalledWith({
        notification_id: makeNotification().notification_id,
      })
    })
  })

  it('marks them all read', async () => {
    const { panel, user } = await openBell()

    await user.click(
      within(panel).getByRole('button', {
        name: labels().markAllRead,
      }),
    )

    await vi.waitFor(() => {
      expect(allRead).toHaveBeenCalledTimes(1)
    })
  })

  it('counts and lists nothing without the permission @denial-visible', async () => {
    count.mockClear()
    list.mockClear()
    renderWithProviders(<NotificationBell />)

    await userEvent.setup().click(
      await screen.findByRole('button', {
        name: labels().trigger(0),
      }),
    )

    const panel = await screen.findByTestId('notification-center-panel')

    expect(
      within(panel).queryByRole('link', {
        name: labels().viewAll,
      }),
    ).toBeNull()
    expect(
      within(panel).getByText(messages.iam.permissions.denied.replace('{permission}', messages.iam.shippedPermissions.__AUDIENCE__.notification.read.title)),
    ).toBeDefined()
    expect(count).not.toHaveBeenCalled()
    expect(list).not.toHaveBeenCalled()
  })

  it('has no accessibility violations @axe-clean', async () => {
    const { container } = await openBell()

    expect(await axe(container)).toHaveNoViolations()
  })
})
