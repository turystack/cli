// turystack:file-if notice_preference
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { apiFailure, renderWithProviders } from '@turystack/react-testing'
import { toast } from '@turystack/react-ui'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { NotificationPreferencesCard } from '@/features/notification/components/notification-preferences-card/notification-preferences-card.js'
import { NOTIFICATION_CHANNELS } from '@/features/notification/components/notification-preferences-card/notification-preferences-card.constants.js'
import { messages } from '@/support/test/messages.js'

vi.mock('@turystack/react-ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@turystack/react-ui')>()),
  toast: {
    error: vi.fn(),
  },
}))

const copy = messages.notification

const PREFERENCES = NOTIFICATION_CHANNELS.map((channel) => ({
  category: 'security',
  channel,
  enabled: true,
}))

const [FIRST] = NOTIFICATION_CHANNELS

function mount(onChangePreference = vi.fn(() => Promise.resolve())) {
  const view = renderWithProviders(
    <NotificationPreferencesCard
      onChangePreference={onChangePreference}
      preferences={PREFERENCES}
    />,
  )

  return {
    container: view.container,
    onChangePreference,
    user: userEvent.setup(),
  }
}

function firstSwitch() {
  return screen.getByRole('switch', {
    name: copy.channels[FIRST],
  })
}

describe('NotificationPreferencesCard', () => {
  it('shows one switch for each channel the product has', () => {
    mount()

    expect(screen.getByText(copy.categories.security.name)).toBeDefined()
    expect(screen.getAllByRole('switch')).toHaveLength(
      NOTIFICATION_CHANNELS.length,
    )
  })

  it('moves the switch at once and hands the change to the app', async () => {
    const { onChangePreference, user } = mount(
      vi.fn(() => new Promise<void>(() => undefined)),
    )

    await user.click(firstSwitch())

    expect(firstSwitch().getAttribute('aria-checked')).toBe('false')
    expect(onChangePreference).toHaveBeenCalledExactlyOnceWith({
      category: 'security',
      channel: FIRST,
      enabled: false,
    })
  })

  it('puts the switch back and says why when the save fails', async () => {
    const { user } = mount(
      vi.fn(() =>
        Promise.reject(apiFailure(403, 'access.forbidden', 'Forbidden')),
      ),
    )

    await user.click(firstSwitch())

    await vi.waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(copy.preferences.notSaved, {
        description: messages.access.errors.forbidden,
      })
    })
    expect(firstSwitch().getAttribute('aria-checked')).toBe('true')
  })

  it('keeps every switch, inert, for a person who cannot change them @denial-visible', () => {
    renderWithProviders(
      <NotificationPreferencesCard
        disabledReason="no permission"
        onChangePreference={vi.fn()}
        preferences={PREFERENCES}
      />,
    )

    expect(firstSwitch().getAttribute('aria-disabled')).toBe('true')
  })

  it('has no accessibility violations @axe-clean', async () => {
    const { container } = mount()

    expect(await axe(container)).toHaveNoViolations()
  })
})
