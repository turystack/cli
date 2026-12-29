import { screen } from '@testing-library/react'
import { renderWithProviders } from '@turystack/react-testing'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { makeUserProfile } from '@/support/test/fixtures/user-profile.js'
import { messages } from '@/support/test/messages.js'
import { UserPreferencesCard } from '@/features/account/components/user-preferences-card/user-preferences-card.js'
import { SHIPPED_PERMISSION_KEYS } from '@/support/shipped-permissions/shipped-permissions.constants.js'

describe('UserPreferencesCard', () => {
  it('holds the zone the dates are shown in, and no save', () => {
    renderWithProviders(
      <UserPreferencesCard
        audience="__ROLE_APP__"
        onUpdateProfile={vi.fn()}
        profile={makeUserProfile()}
      />,
    {
      permissions: [
        ...SHIPPED_PERMISSION_KEYS,
      ],
    },
  )

    expect(
      screen.getByRole('combobox', {
        name: messages.iam.profile.zone.label,
      }),
    ).toBeDefined()
    expect(screen.queryByRole('button', {
      name: /save/iu,
    })).toBeNull()
  })

  it('puts the language the app hands it above the zone', async () => {
    const { container } = renderWithProviders(
      <UserPreferencesCard
        audience="__ROLE_APP__"
        language={<span>the language field</span>}
        onUpdateProfile={vi.fn()}
        profile={makeUserProfile()}
      />,
    {
      permissions: [
        ...SHIPPED_PERMISSION_KEYS,
      ],
    },
  )

    expect(screen.getByText('the language field')).toBeDefined()
    expect(await axe(container)).toHaveNoViolations()
  })
})
