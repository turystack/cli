// turystack:file-if notice_in_app
import { act } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  apiFailure,
  renderHookWithProviders,
} from '@turystack/react-testing'
import { toast } from '@turystack/react-ui'

import { answerWith } from '__SCOPE__/web-ui/testing'

import { markAllNotificationsRead } from '@/~sdk/notification/mark-all-notifications-read'
import { markNotificationRead } from '@/~sdk/notification/mark-notification-read'
import { markNotificationUnread } from '@/~sdk/notification/mark-notification-unread'
import messages from '@/i18n/__BASE_LOCALE__/index'
import { makeNotification } from '@/support/test/fixtures/notification'

import { useNotificationActions } from './use-notification-actions'

vi.mock('@turystack/react-ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@turystack/react-ui')>()),
  toast: {
    error: vi.fn(),
  },
}))

const allRead = vi.fn()
const read = vi.fn()
const unread = vi.fn()

answerWith(markAllNotificationsRead, allRead)
answerWith(markNotificationRead, read)
answerWith(markNotificationUnread, unread)

const ITEM = {
  at: new Date('2026-09-07T09:41:33.000Z'),
  id: 'ntf_00UTbTz3Q02vbMIZo4Vbukdc',
  title: 'New sign-in',
}
const NOTICE = {
  notification_id: ITEM.id,
}

function mount() {
  return renderHookWithProviders(() => useNotificationActions()).result.current
}

beforeEach(() => {
  allRead.mockResolvedValue({
    total: 1,
    unread: 0,
  })
  read.mockReset().mockResolvedValue(makeNotification())
  unread.mockResolvedValue(makeNotification())
})

describe('useNotificationActions', () => {
  it('marks one read, one unread and all of them read', async () => {
    const actions = mount()

    act(() => {
      actions.markRead({
        ...ITEM,
        read: false,
      })
      actions.markUnread({
        ...ITEM,
        read: true,
      })
      actions.markAllRead()
    })

    await vi.waitFor(() => {
      expect(read).toHaveBeenCalledWith(NOTICE)
      expect(unread).toHaveBeenCalledWith(NOTICE)
      expect(allRead).toHaveBeenCalledTimes(1)
    })
  })

  it('asks nothing for one already read', () => {
    const actions = mount()

    act(() => {
      actions.markRead({
        ...ITEM,
        read: true,
      })
    })

    expect(read).not.toHaveBeenCalled()
  })

  it('says why it did not work', async () => {
    read.mockRejectedValue(
      apiFailure(403, 'access.forbidden', 'Forbidden'),
    )

    const actions = mount()

    act(() => {
      actions.markRead({
        ...ITEM,
        read: false,
      })
    })

    await vi.waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(messages.notification.notDone, {
        description: messages.access.errors.forbidden,
      })
    })
  })
})
