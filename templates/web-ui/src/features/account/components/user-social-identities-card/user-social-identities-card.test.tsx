// turystack:file-if sign_in_social
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from '@turystack/react-ui'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { apiFailure, renderWithProviders } from '@turystack/react-testing'

import { UserSocialIdentitiesCard } from '@/features/account/components/user-social-identities-card/user-social-identities-card.js'
import { USER_SOCIAL_PROVIDER_NAMES } from '@/features/account/components/user-social-identities-card/user-social-identities-card.constants.js'
import type { UserSocialIdentity } from '@/register.js'
import { SHIPPED_PERMISSION_KEYS } from '@/support/shipped-permissions/shipped-permissions.constants.js'
import { makeUserSocialIdentity } from '@/support/test/fixtures/user-profile.js'
import { messages } from '@/support/test/messages.js'

vi.mock('@turystack/react-ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@turystack/react-ui')>()),
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}))

const copy = messages.iam.profile.socialIdentities
const provider = USER_SOCIAL_PROVIDER_NAMES.__SOCIAL_PROVIDER__

function worded(text: string) {
  return text.replace('{provider}', provider)
}

function mount(
  identities: UserSocialIdentity[] = [
    makeUserSocialIdentity(),
  ],
  permissions: readonly string[] = SHIPPED_PERMISSION_KEYS,
) {
  const unlink = vi.fn<(id: string) => Promise<unknown>>(() =>
    Promise.resolve(),
  )
  const view = renderWithProviders(
    <UserSocialIdentitiesCard
      audience="__ROLE_APP__"
      identities={identities}
      onUnlinkSocialIdentity={unlink}
    />,
    {
      permissions: [
        ...permissions,
      ],
    },
  )

  return {
    ...view,
    unlink,
    user: userEvent.setup(),
  }
}

function unlinkButton() {
  return screen.getByRole('button', {
    name: worded(copy.unlinkOf),
  })
}

async function confirmUnlink(user: ReturnType<typeof userEvent.setup>) {
  await user.click(unlinkButton())

  const dialog = await screen.findByRole('alertdialog', {
    name: worded(copy.unlinkTitle),
  })

  await user.click(
    within(dialog).getByRole('button', {
      name: copy.unlink,
    }),
  )

  return dialog
}

describe('UserSocialIdentitiesCard', () => {
  it('reads each linked account: its provider, its address and when it was linked', () => {
    mount()

    expect(screen.getByText(copy.title)).toBeDefined()
    expect(screen.getByText(provider)).toBeDefined()
    expect(
      screen.getByText(new RegExp(`ana@provider\\.test · ${copy.linked}`, 'u')),
    ).toBeDefined()
  })

  it('reads an account whose provider told no address', () => {
    mount([
      makeUserSocialIdentity({
        provider_email: null,
      }),
    ])

    expect(screen.getByText(provider)).toBeDefined()
    expect(screen.queryByText(/ · /u)).toBeNull()
  })

  it('shows nothing to who has no linked account', () => {
    mount([])

    expect(screen.queryByText(copy.title)).toBeNull()
  })

  it('unlinks one after the confirmation, and says so', async () => {
    const { unlink, user } = mount()

    await confirmUnlink(user)

    expect(unlink).toHaveBeenCalledWith(
      makeUserSocialIdentity().user_social_identity_id,
    )
    await vi.waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(worded(copy.unlinked))
    })
  })

  it('keeps the confirmation open with a refusal, in its words', async () => {
    const { unlink, user } = mount()

    unlink.mockRejectedValue(
      apiFailure(422, 'iam.last_sign_in_method', 'Last sign-in method'),
    )

    const dialog = await confirmUnlink(user)

    expect(
      await within(dialog).findByText(messages.iam.errors.last_sign_in_method),
    ).toBeDefined()
  })

  it('reports an unlinking that failed unexpectedly, keeping the confirmation open', async () => {
    const report = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const { unlink, user } = mount()

    unlink.mockRejectedValue(
      apiFailure(503, 'SERVICE_UNAVAILABLE', 'Unavailable'),
    )

    const dialog = await confirmUnlink(user)

    expect(
      await within(dialog).findByText(messages.app.errors.service_unavailable),
    ).toBeDefined()
    expect(report).toHaveBeenCalled()
  })

  it('keeps the only way to sign in linked, inert, with the reason @denial-visible', async () => {
    const { user } = mount([
      makeUserSocialIdentity({
        can: {
          unlink: {
            allowed: false,
            reason: 'iam.last_sign_in_method',
          },
        },
      }),
    ])

    expect(unlinkButton().getAttribute('aria-disabled')).toBe('true')
    expect(
      screen.getAllByText(messages.iam.errors.last_sign_in_method).length,
    ).toBeGreaterThan(0)

    await user.click(unlinkButton())

    expect(screen.queryByRole('alertdialog')).toBeNull()
  })

  it('stays inert without the permission @denial-visible', () => {
    mount(undefined, [])

    expect(unlinkButton().getAttribute('aria-disabled')).toBe('true')
  })

  it('has no accessibility violations @axe-clean', async () => {
    const { container } = mount()

    expect(await axe(container)).toHaveNoViolations()
  })
})
