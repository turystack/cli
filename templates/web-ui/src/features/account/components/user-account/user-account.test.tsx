import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import {
  apiFailure,
  renderWithProviders,
} from '@turystack/react-testing'
// turystack:if company
import { Building2Icon } from '@turystack/react-icons'
// turystack:end

import { makeCodeDispatch } from '@/support/test/fixtures/code-dispatch.js'
import { UserAccount } from '@/features/account/components/user-account/user-account.js'
import type {
  UserAccountProps,
  UserAccountSecurity,
} from '@/features/account/components/user-account/user-account.types.js'
import {
  deniedOutcome,
  failedOutcome,
  successOutcome,
} from '@/support/test/fixtures/data-outcome.js'
import { makeUserAccountDeletion } from '@/support/test/fixtures/user-account-deletion.js'
import { makeUserAvatarUpload } from '@/support/test/fixtures/user-avatar.js'
// turystack:if sign_in_social
import {
  makeUserProfile,
  makeUserSocialIdentity,
} from '@/support/test/fixtures/user-profile.js'
// turystack:else
import { makeUserProfile } from '@/support/test/fixtures/user-profile.js'
// turystack:end
import { makeUserSessionsRead } from '@/support/test/fixtures/user-sessions.js'
import { messages } from '@/support/test/messages.js'
import { SHIPPED_PERMISSION_KEYS } from '@/support/shipped-permissions/shipped-permissions.constants.js'

const copy = messages.iam.account
const changeName = messages.iam.profile.details.changeOf.replace(
  '{field}',
  messages.iam.profile.name.label,
)

function makeSecurity(): UserAccountSecurity {
  return {
// turystack:if sign_in_password
    changePassword: vi.fn(() => Promise.resolve()),
// turystack:end
    // turystack:if email_proof
    confirmEmailChange: vi.fn(() => Promise.resolve()),
    // turystack:end
    // turystack:if phone_proof
    confirmPhoneChange: vi.fn(() => Promise.resolve()),
    // turystack:end
    // turystack:if email_proof
    requestEmailChange: vi.fn(() => Promise.resolve(makeCodeDispatch())),
    // turystack:end
    // turystack:if phone_proof
    requestPhoneChange: vi.fn(() => Promise.resolve(makeCodeDispatch())),
    // turystack:end
    revokeOtherSessions: vi.fn(() =>
      Promise.resolve({
        revoked: 1,
      }),
    ),
    revokeSession: vi.fn(() => Promise.resolve()),
// turystack:if email_verification
    sendVerificationCode: vi.fn(() => Promise.resolve(makeCodeDispatch())),
// turystack:end
    sessions: makeUserSessionsRead(),
    // turystack:if sign_in_social
    unlinkSocialIdentity: vi.fn(() => Promise.resolve()),
    // turystack:end
// turystack:if email_verification
    verifyContact: vi.fn(() => Promise.resolve()),
// turystack:end
  }
}

function mount(overrides: Partial<UserAccountProps> = {}) {
  const profile = makeUserProfile()
  const onShownSectionChange = vi.fn()
  const onUpdateProfile = vi.fn(() => Promise.resolve())

  renderWithProviders(
    <UserAccount
      audience="__ROLE_APP__"
      avatarUpload={makeUserAvatarUpload()}
      onEndSession={vi.fn(() => Promise.resolve())}
      onShownSectionChange={onShownSectionChange}
      onUpdateProfile={onUpdateProfile}
      outcome={successOutcome(profile)}
      profile={profile}
      {...overrides}
    />,
    {
      permissions: [
        ...SHIPPED_PERMISSION_KEYS,
      ],
    },
  )

  return {
    onShownSectionChange,
    onUpdateProfile,
  }
}

async function openSection(label: string) {
  const user = userEvent.setup()

  await user.click(
    await screen.findByRole('button', {
      name: /Ana Ribeiro/u,
    }),
  )
  await user.click(
    await screen.findByRole('menuitem', {
      name: label,
    }),
  )

  return {
    dialog: await screen.findByRole('dialog'),
    user,
  }
}

describe('UserAccount', () => {
  it('opens the profile in the settings and hands the name typed to the app', async () => {
    const { onShownSectionChange, onUpdateProfile } = mount()

    const { dialog, user } = await openSection(copy.profile.label)

    expect(onShownSectionChange).toHaveBeenLastCalledWith('profile')

    await user.click(
      await within(dialog).findByRole('button', {
        name: changeName,
      }),
    )

    const nameDialog = await screen.findByRole('dialog', {
      name: messages.iam.profile.name.title,
    })
    const field = within(nameDialog).getByRole('textbox', {
      name: messages.iam.profile.name.label,
    })

    await user.clear(field)
    await user.type(field, 'Ana Souza')
    await user.click(
      within(nameDialog).getByRole('button', {
        name: messages.iam.profile.name.submit,
      }),
    )

    await vi.waitFor(() => {
      expect(onUpdateProfile).toHaveBeenCalledWith({
        name: 'Ana Souza',
      })
    })
  })

  it('ends the profile with the deletion of the account, where the audience has it', async () => {
    const deletion = makeUserAccountDeletion()

    mount({
      deletion,
    })

    const { dialog, user } = await openSection(copy.profile.label)

    await user.click(
      await within(dialog).findByRole('button', {
        name: messages.iam.profile.deletion.delete,
      }),
    )

    expect(deletion.onOpenChange).toHaveBeenCalledWith(true)
  })

  it('holds no deletion where the audience has none', async () => {
    mount()

    const { dialog } = await openSection(copy.profile.label)

    await within(dialog).findByRole('button', {
      name: changeName,
    })
    expect(
      within(dialog).queryByRole('button', {
        name: messages.iam.profile.deletion.delete,
      }),
    ).toBeNull()
  })

  // turystack:if email_verification && !sign_in_password
  it('verifies the email in the profile, where the audience has the security', async () => {
    const security = makeSecurity()

    mount({
      outcome: successOutcome(
        makeUserProfile({
          email_verified: false,
        }),
      ),
      security,
    })

    const { dialog, user } = await openSection(copy.profile.label)

    await user.click(
      await within(dialog).findByRole('button', {
        name: messages.iam.security.contact.verifyEmail,
      }),
    )

    expect(
      await screen.findByRole('dialog', {
        name: messages.iam.security.contact.emailTitle,
      }),
    ).toBeDefined()
  })

  // turystack:end
  // turystack:if sign_in_social
  it('lists the linked accounts in the profile, where the audience has the security', async () => {
    const profile = makeUserProfile({
      social_identities: [
        makeUserSocialIdentity(),
      ],
    })

    mount({
      outcome: successOutcome(profile),
      security: makeSecurity(),
    })

    const { dialog } = await openSection(copy.profile.label)

    expect(
      await within(dialog).findByText(messages.iam.profile.socialIdentities.title),
    ).toBeDefined()
  })

  // turystack:end
  it('opens the preferences, with the time zone and the language field the app gave it', async () => {
    mount({
      languageSetting: <span>the language field</span>,
    })

    const { dialog } = await openSection(copy.preferences.label)

    expect(
      await within(dialog).findByRole('combobox', {
        name: messages.iam.profile.zone.label,
      }),
    ).toBeDefined()
    expect(within(dialog).getByText('the language field')).toBeDefined()
  })

// turystack:if sign_in_password
  it('opens the security and the sessions, saying which is on screen until the settings close', async () => {
// turystack:else
  it('opens the sessions, saying which is on screen until the settings close', async () => {
// turystack:end
    const security = makeSecurity()
    const { onShownSectionChange } = mount({
      security,
    })

// turystack:if sign_in_password
    const { dialog, user } = await openSection(copy.security.label)
// turystack:else
    const { dialog, user } = await openSection(copy.sessions.label)
// turystack:end

// turystack:if sign_in_password
    expect(
      await within(dialog).findByRole('button', {
        name: messages.iam.security.password.change,
      }),
    ).toBeDefined()
    expect(onShownSectionChange).toHaveBeenLastCalledWith('security')

    await user.click(
      within(dialog).getByRole('button', {
        name: copy.sessions.label,
      }),
    )

// turystack:end
    expect(await within(dialog).findByText('Safari on iOS')).toBeDefined()
    expect(onShownSectionChange).toHaveBeenLastCalledWith('sessions')

    await user.keyboard('{Escape}')

    await vi.waitFor(() => {
      expect(onShownSectionChange).toHaveBeenLastCalledWith(undefined)
    })
  })

// turystack:if notice_preference
  it('opens where the notices reach the person, in an app that gives it', async () => {
    const { onShownSectionChange } = mount({
      notifications: <span>the switches</span>,
    })
    const { dialog } = await openSection(copy.notifications.label)

    expect(within(dialog).getByText('the switches')).toBeDefined()
    expect(onShownSectionChange).toHaveBeenLastCalledWith('notifications')
  })

// turystack:end
  // turystack:if company
  it('opens what the app manages from the settings’ rail, never from the menu', async () => {
    const { onShownSectionChange } = mount({
      management: {
        label: 'Organization',
        sections: [
          {
            content: <span>the organization’s management</span>,
            description: 'Its name, its address, and how it works.',
            icon: <Building2Icon size={16} />,
            id: 'organization',
            label: 'Ribeiro Turismo',
          },
        ],
      },
    })

    const { dialog, user } = await openSection(copy.profile.label)

    expect(
      screen.queryByRole('menuitem', {
        name: 'Ribeiro Turismo',
      }),
    ).toBeNull()

    await user.click(
      within(dialog).getByRole('button', {
        name: 'Ribeiro Turismo',
      }),
    )

    expect(
      await within(dialog).findByText('the organization’s management'),
    ).toBeDefined()
    expect(onShownSectionChange).toHaveBeenLastCalledWith('organization')
  })

  // turystack:end
  it('holds no more than the profile and the preferences where the audience has no security', async () => {
    const user = userEvent.setup()

    mount()

    await user.click(
      await screen.findByRole('button', {
        name: /Ana Ribeiro/u,
      }),
    )

    const rows = await screen.findAllByRole('menuitem')

    expect(rows.map((row) => row.textContent)).toEqual([
      copy.profile.label,
      copy.preferences.label,
      expect.any(String),
    ])
  })

  it('says why the profile is out of reach, with no retry @denial-visible', async () => {
    mount({
      outcome: deniedOutcome(messages.iam.errors.out_of_scope),
    })

    const { dialog } = await openSection(copy.profile.label)

    expect(
      await within(dialog).findByText(messages.iam.errors.out_of_scope),
    ).toBeDefined()
    expect(
      within(dialog).queryByRole('button', {
        name: messages.app.actions.tryAgain,
      }),
    ).toBeNull()
  })

  it('says a failed read in its words, and asks for it again on retry', async () => {
    const outcome = failedOutcome<ReturnType<typeof makeUserProfile>>(
      apiFailure(503, 'SERVICE_UNAVAILABLE', 'Unavailable'),
    )

    mount({
      outcome,
    })

    const { dialog, user } = await openSection(copy.profile.label)

    await user.click(
      await within(dialog).findByRole('button', {
        name: messages.app.actions.tryAgain,
      }),
    )

    expect(outcome.retry).toHaveBeenCalledTimes(1)
  })

  it('has no accessibility violations with the settings open @axe-clean', async () => {
    mount({
      deletion: makeUserAccountDeletion(),
      security: makeSecurity(),
    })

    const { dialog } = await openSection(copy.profile.label)

    await within(dialog).findByRole('button', {
      name: changeName,
    })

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
