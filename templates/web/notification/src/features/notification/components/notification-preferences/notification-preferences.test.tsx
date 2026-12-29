// turystack:file-if notice_preference
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { apiFailure, renderWithProviders } from '@turystack/react-testing'
import type { PermissionId } from '@turystack/react-ui'

import { answerWith } from '__SCOPE__/web-ui/testing'

import { listNotificationPreferences } from '@/~sdk/notification-preference/list-notification-preferences'
import { updateNotificationPreferences } from '@/~sdk/notification-preference/update-notification-preferences'
import messages from '@/i18n/__BASE_LOCALE__/index'
import { makeNotificationPreferences } from '@/support/test/fixtures/notification'

import { NotificationPreferences } from './notification-preferences'

const READ: PermissionId[] = [
  '__AUDIENCE__:notification_preference.read',
]

const read = vi.fn()
const save = vi.fn()

answerWith(listNotificationPreferences, read)
answerWith(updateNotificationPreferences, save)

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

function retry() {
  return screen.queryByRole('button', {
    name: messages.app.actions.tryAgain,
  })
}

describe('the outcomes of the switches read @five-outcomes', () => {
  it('pending: offers no switch and no retry yet', () => {
    read.mockReturnValue(new Promise(() => undefined))

    renderWithProviders(<NotificationPreferences />, {
      permissions: [
        ...READ,
        '__AUDIENCE__:notification_preference.update',
      ],
    })

    expect(screen.queryByRole('switch')).toBeNull()
    expect(retry()).toBeNull()
  })

  it('error: the refusal in its words, with a retry', async () => {
    read.mockRejectedValue(
      apiFailure(503, 'SERVICE_UNAVAILABLE', 'Service Unavailable'),
    )

    renderWithProviders(<NotificationPreferences />, {
      permissions: [
        ...READ,
        '__AUDIENCE__:notification_preference.update',
      ],
    })

    expect(
      await screen.findByText(messages.app.errors.service_unavailable),
    ).toBeDefined()
    expect(retry()).not.toBeNull()
  })

  it('denied: the reason, with no retry @denial-visible', async () => {
    read.mockRejectedValue(apiFailure(403, 'access.forbidden', 'Forbidden'))

    renderWithProviders(<NotificationPreferences />, {
      permissions: [
        ...READ,
        '__AUDIENCE__:notification_preference.update',
      ],
    })

    expect(
      await screen.findByText(messages.access.errors.forbidden),
    ).toBeDefined()
    expect(retry()).toBeNull()
  })

  it('success: one switch for each channel', async () => {
    read.mockResolvedValue(makeNotificationPreferences())

    renderWithProviders(<NotificationPreferences />, {
      permissions: [
        ...READ,
        '__AUDIENCE__:notification_preference.update',
      ],
    })

    expect(await screen.findAllByRole('switch')).toHaveLength(
      makeNotificationPreferences().preferences.length,
    )
  })
})

describe('NotificationPreferences', () => {
  it('saves the switch alone, and keeps what the API answered', async () => {
    const user = userEvent.setup()
    const [first, ...others] = makeNotificationPreferences().preferences
    const changed = {
      ...first,
      enabled: false,
    }

    read.mockReset().mockResolvedValue(makeNotificationPreferences())
    save.mockResolvedValue({
      always: [],
      preferences: [
        changed,
        ...others,
      ],
    })

    renderWithProviders(<NotificationPreferences />, {
      permissions: [
        ...READ,
        '__AUDIENCE__:notification_preference.update',
      ],
    })

    const [control] = await screen.findAllByRole('switch')

    await user.click(control as HTMLElement)

    await vi.waitFor(() => {
      expect(save).toHaveBeenCalledExactlyOnceWith({
        body: {
          preferences: [
            changed,
          ],
        },
      })
    })
    await vi.waitFor(() => {
      expect(
        screen.getAllByRole('switch')[0]?.getAttribute('aria-checked'),
      ).toBe('false')
    })
    expect(read).toHaveBeenCalledTimes(1)
  })

  it('has no accessibility violations @axe-clean', async () => {
    read.mockResolvedValue(makeNotificationPreferences())

    const { container } = renderWithProviders(<NotificationPreferences />, {
      permissions: [
        ...READ,
        '__AUDIENCE__:notification_preference.update',
      ],
    })

    await screen.findAllByRole('switch')

    expect(await axe(container)).toHaveNoViolations()
  })
})
