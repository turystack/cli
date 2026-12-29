import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithProviders } from '@turystack/react-testing'

import { UserAccountWithLanguage } from '@/layouts/user-account-with-language/user-account-with-language.js'
import {
  applicationLocaleNames,
  applicationLocales,
} from '@/support/application-locales/application-locales.constants.js'
import { successOutcome } from '@/support/test/fixtures/data-outcome.js'
import { makeUserAvatarUpload } from '@/support/test/fixtures/user-avatar.js'
import { makeUserProfile } from '@/support/test/fixtures/user-profile.js'
import { messages } from '@/support/test/messages.js'
import { SHIPPED_PERMISSION_KEYS } from '@/support/shipped-permissions/shipped-permissions.constants.js'

const copy = messages.iam.account

function mount(onSave = vi.fn(() => Promise.resolve())) {
  const profile = makeUserProfile()
  const user = userEvent.setup()

  renderWithProviders(
    <UserAccountWithLanguage
      audience="__ROLE_APP__"
      avatarUpload={makeUserAvatarUpload()}
      locale={{
        onSave,
        saved: profile.user.locale,
      }}
      onEndSession={vi.fn(() => Promise.resolve())}
      onUpdateProfile={vi.fn(() => Promise.resolve())}
      outcome={successOutcome(profile)}
      profile={profile}
    />,
    {
      permissions: [
        ...SHIPPED_PERMISSION_KEYS,
      ],
    },
  )

  return {
    onSave,
    user,
  }
}

async function openMenu(user: ReturnType<typeof userEvent.setup>) {
  await user.click(
    await screen.findByRole('button', {
      name: /Ana Ribeiro/u,
    }),
  )
}

describe('UserAccountWithLanguage', () => {
  it('keeps the language out of the account menu', async () => {
    const { user } = mount()

    await openMenu(user)
    await screen.findAllByRole('menuitem')

    for (const locale of applicationLocales) {
      expect(
        screen.queryByRole('menuitemradio', {
          name: applicationLocaleNames[locale],
        }),
      ).toBeNull()
    }
  })

  it('puts the language field in the preferences', async () => {
    const { user } = mount()

    await openMenu(user)
    await user.click(
      await screen.findByRole('menuitem', {
        name: copy.preferences.label,
      }),
    )

    expect(
      await within(await screen.findByRole('dialog')).findByRole('combobox', {
        name: messages.app.locale.label,
      }),
    ).toBeDefined()
  })
})
