import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import {
  apiFailure,
  renderWithProviders,
} from '@turystack/react-testing'
import { componentMessages } from '@turystack/react-i18n'

import { UserAccountMenu } from '@/features/account/components/user-account-menu/user-account-menu.js'
import type { UserProfile } from '@/register.js'
import {
  applicationBaseLocale,
  applicationLocaleNames,
  applicationLocales,
} from '@/support/application-locales/application-locales.constants.js'
import { reportError } from '@/support/report-error/report-error.js'
import { makeUserProfile } from '@/support/test/fixtures/user-profile.js'
import { messages } from '@/support/test/messages.js'

vi.mock('@/support/report-error/report-error.js', () => ({
  reportError: vi.fn(),
}))

const end = vi.fn(() => new Promise<unknown>(() => undefined))

const copy = messages.iam.account

const components = componentMessages[applicationBaseLocale]

/** `null` is a profile still on its way: the read has not arrived. */
async function open(
  profile: UserProfile | null = makeUserProfile(),
  onOpenSettings = vi.fn(),
) {
  const arrived = profile ?? undefined
  const user = userEvent.setup()
  const menu = (
    <UserAccountMenu
      onEndSession={end}
      onOpenSettings={onOpenSettings}
      profile={arrived}
      sections={[
        'profile',
// turystack:if sign_in_password
        'security',
// turystack:end
        'sessions',
      ]}
    />
  )
  const view = renderWithProviders(menu)

  await user.click(
    screen.getByRole('button', {
      name: new RegExp(arrived?.user.name ?? copy.group, 'u'),
    }),
  )

  return {
    container: view.container,
    onOpenSettings,
    user,
  }
}

async function signOutRow() {
  const rows = await screen.findAllByRole('menuitem')

  return rows.at(-1) as HTMLElement
}

describe('the account menu', () => {
  it('says who is signed in', async () => {
    await open()

    expect((await screen.findAllByText(/Ana Ribeiro/u)).length).toBeGreaterThan(0)
    // turystack:if email_required
    expect(screen.getByText('ana@acme.test')).toBeDefined()
    // turystack:else
    expect(screen.getByText('+5511998877665')).toBeDefined()
    // turystack:end
  })

  it('opens the settings on the section the person picked', async () => {
    const { onOpenSettings, user } = await open()

    await user.click(
      await screen.findByRole('menuitem', {
        name: copy.sessions.label,
      }),
    )

    await vi.waitFor(() => {
      expect(onOpenSettings).toHaveBeenCalledWith('sessions')
    })
  })

  it('lists each section the app holds, in order, above the way out', async () => {
    await open()

    const rows = await screen.findAllByRole('menuitem')

    expect(rows.map((row) => row.textContent)).toEqual([
      copy.profile.label,
// turystack:if sign_in_password
      copy.security.label,
// turystack:end
      copy.sessions.label,
      expect.any(String),
    ])
  })

  it('asks before signing out, and hands the sign-out to the app once confirmed', async () => {
    end.mockResolvedValue(undefined)

    const { user } = await open()

    await user.click(await signOutRow())

    const confirmation = await screen.findByRole('alertdialog', {
      name: messages.app.account.signOutTitle,
    })

    expect(end).not.toHaveBeenCalled()

    await user.click(
      within(confirmation).getByRole('button', {
        name: messages.app.account.signOut,
      }),
    )

    await vi.waitFor(() => {
      expect(end).toHaveBeenCalledTimes(1)
    })
  })

  it('keeps the confirmation open saying why when the API could not sign them out', async () => {
    const failure = apiFailure(503, 'SERVICE_UNAVAILABLE', 'Unavailable')

    end.mockRejectedValue(failure)

    const { user } = await open()

    await user.click(await signOutRow())

    const confirmation = await screen.findByRole('alertdialog', {
      name: messages.app.account.signOutTitle,
    })

    await user.click(
      within(confirmation).getByRole('button', {
        name: messages.app.account.signOut,
      }),
    )

    expect(
      await within(confirmation).findByText(
        messages.app.errors.service_unavailable,
      ),
    ).toBeDefined()
    expect(reportError).toHaveBeenCalledWith(failure)
  })

  it('keeps the confirmation open with a sign-out the API refused, reporting nothing', async () => {
    end.mockRejectedValue(apiFailure(409, 'access.forbidden', 'Forbidden'))
    vi.mocked(reportError).mockClear()

    const { user } = await open()

    await user.click(await signOutRow())

    const confirmation = await screen.findByRole('alertdialog', {
      name: messages.app.account.signOutTitle,
    })

    await user.click(
      within(confirmation).getByRole('button', {
        name: messages.app.account.signOut,
      }),
    )

    expect(
      await within(confirmation).findByText(messages.access.errors.forbidden),
    ).toBeDefined()
    expect(reportError).not.toHaveBeenCalled()
  })

  it('offers the appearance as a pill of System, Light and Dark, under its label', async () => {
    await open()

    const appearance = await screen.findByRole('group', {
      name: components.accountMenu.appearance,
    })

    expect(
      within(appearance)
        .getAllByRole('menuitemradio')
        .map((segment) => segment.textContent),
    ).toEqual([
      components.colorSchemeSwitcher.system,
      components.colorSchemeSwitcher.light,
      components.colorSchemeSwitcher.dark,
    ])
  })

  it('offers no language: it lives in the preferences alone', async () => {
    await open()

    await screen.findAllByRole('menuitem')

    for (const locale of applicationLocales) {
      expect(
        screen.queryByRole('menuitemradio', {
          name: applicationLocaleNames[locale],
        }),
      ).toBeNull()
    }
  })

  it('still offers the settings and the way out before the profile arrives', async () => {
    await open(null)

    expect(
      await screen.findByRole('menuitem', {
        name: copy.profile.label,
      }),
    ).toBeDefined()
    // turystack:if email_required
    expect(screen.queryByText('ana@acme.test')).toBeNull()
    // turystack:else
    expect(screen.queryByText('+5511998877665')).toBeNull()
    // turystack:end
  })

  it('has no accessibility violations while open @axe-clean', async () => {
    await open()
    await screen.findAllByRole('menuitem')

    // The open menu is portalled to the body, outside every landmark by
    // design; the rest of the rules still read it.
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
