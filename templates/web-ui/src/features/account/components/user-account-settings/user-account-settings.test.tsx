import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { renderWithProviders } from '@turystack/react-testing'
// turystack:if company
import { Building2Icon } from '@turystack/react-icons'
// turystack:end

import { UserAccountSettings } from '@/features/account/components/user-account-settings/user-account-settings.js'
import type {
  UserAccountSettingsProps,
  UserAccountSettingsSectionId,
} from '@/features/account/components/user-account-settings/user-account-settings.types.js'
import { messages } from '@/support/test/messages.js'

const copy = messages.iam.account

// turystack:if company
const MANAGEMENT: UserAccountSettingsProps['management'] = {
  label: 'Organization',
  sections: [
    {
      content: 'the organization',
      description: 'Its name, its address, and how it works.',
      icon: <Building2Icon size={16} />,
      id: 'organization',
      label: 'Ribeiro Turismo',
    },
  ],
}
// turystack:end

function mount(
  section: UserAccountSettingsSectionId = 'profile',
  sections: UserAccountSettingsProps['sections'] = {
    profile: 'the profile',
// turystack:if sign_in_password
    security: 'the security',
// turystack:end
    sessions: 'the sessions',
  },
  // turystack:if company
  management?: UserAccountSettingsProps['management'],
  // turystack:end
) {
  const onOpenChange = vi.fn()
  const onSectionChange = vi.fn()

  renderWithProviders(
    <UserAccountSettings
      // turystack:if company
      management={management}
      // turystack:end
      onOpenChange={onOpenChange}
      onSectionChange={onSectionChange}
      open
      section={section}
      sections={sections}
    />,
  )

  return {
    onOpenChange,
    onSectionChange,
  }
}

describe('UserAccountSettings', () => {
  it('names the open section in its header and shows what the app gave it', async () => {
// turystack:if sign_in_password
    mount('security')
// turystack:else
    mount('sessions')
// turystack:end

    const dialog = await screen.findByRole('dialog')

// turystack:if sign_in_password
    expect(within(dialog).getByText(copy.security.description)).toBeDefined()
    expect(within(dialog).getByText('the security')).toBeDefined()
// turystack:else
    expect(within(dialog).getByText(copy.sessions.description)).toBeDefined()
    expect(within(dialog).getByText('the sessions')).toBeDefined()
// turystack:end
    expect(within(dialog).queryByText('the profile')).toBeNull()
  })

  it('marks the open section in the rail, and hands a pick up', async () => {
    const user = userEvent.setup()
    const { onSectionChange } = mount('profile')

    const profile = await screen.findByRole('button', {
      name: copy.profile.label,
    })

    expect(profile.getAttribute('aria-current')).toBe('page')

    await user.click(
      screen.getByRole('button', {
        name: copy.sessions.label,
      }),
    )

    expect(onSectionChange).toHaveBeenCalledWith('sessions')
  })

  it('lists only the sections the app holds, and opens the first for one it does not', async () => {
    mount('sessions', {
      profile: 'the profile',
    })

    const dialog = await screen.findByRole('dialog')

    expect(within(dialog).getByText('the profile')).toBeDefined()
    expect(
      within(dialog).queryByRole('button', {
        name: copy.sessions.label,
      }),
    ).toBeNull()
  })

  it('holds a rail and no header while the app gives it no section', async () => {
    mount('profile', {})

    const dialog = await screen.findByRole('dialog')

    expect(within(dialog).getByText(copy.title)).toBeDefined()
    expect(within(dialog).queryByText(copy.profile.description)).toBeNull()
  })

  // turystack:if company
  it('holds the app’s management sections in a group of their own, after the person’s', async () => {
    const user = userEvent.setup()
    const { onSectionChange } = mount('profile', undefined, MANAGEMENT)

    const dialog = await screen.findByRole('dialog')

    expect(within(dialog).getByText('Organization')).toBeDefined()

    const buttons = within(dialog)
      .getAllByRole('button')
      .map((button) => button.textContent)

    expect(buttons.indexOf('Ribeiro Turismo')).toBeGreaterThan(
      buttons.indexOf(copy.sessions.label),
    )

    await user.click(
      within(dialog).getByRole('button', {
        name: 'Ribeiro Turismo',
      }),
    )

    expect(onSectionChange).toHaveBeenCalledWith('organization')
  })

  it('opens a management section with its own name and description', async () => {
    mount('organization', undefined, MANAGEMENT)

    const dialog = await screen.findByRole('dialog', {
      name: 'Ribeiro Turismo',
    })

    expect(
      within(dialog).getByText('Its name, its address, and how it works.'),
    ).toBeDefined()
    expect(within(dialog).getByText('the organization')).toBeDefined()
    expect(within(dialog).queryByText('the profile')).toBeNull()
  })

  // turystack:end
  it('hands the close up', async () => {
    const user = userEvent.setup()
    const { onOpenChange } = mount()

    await screen.findByRole('dialog')
    await user.keyboard('{Escape}')

    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('has no accessibility violations @axe-clean', async () => {
    mount()

    await screen.findByRole('dialog')

    expect(
      await axe(document.body, {
        rules: {
          region: {
            enabled: false,
          },
        },
      }),
    ).toHaveNoViolations()
  })
})
