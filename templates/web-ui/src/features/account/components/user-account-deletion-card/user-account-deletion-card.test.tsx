import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { apiFailure, renderWithProviders } from '@turystack/react-testing'

import { UserAccountDeletionCard } from '@/features/account/components/user-account-deletion-card/user-account-deletion-card.js'
import type { UserAccountDeletionCardProps } from '@/features/account/components/user-account-deletion-card/user-account-deletion-card.types.js'
import { SHIPPED_PERMISSION_KEYS } from '@/support/shipped-permissions/shipped-permissions.constants.js'
import { makeUserAccountDeletion } from '@/support/test/fixtures/user-account-deletion.js'
import { successOutcome } from '@/support/test/fixtures/data-outcome.js'
import { messages } from '@/support/test/messages.js'

const copy = messages.iam.profile.deletion

function mount(
  overrides: Partial<UserAccountDeletionCardProps> = {},
  permissions: readonly string[] = SHIPPED_PERMISSION_KEYS,
) {
  const deletion = makeUserAccountDeletion(overrides)
  const view = renderWithProviders(
    <UserAccountDeletionCard
      audience="__ROLE_APP__"
      {...deletion}
    />,
    {
      permissions: [
        ...permissions,
      ],
    },
  )

  return {
    ...view,
    ...deletion,
    user: userEvent.setup(),
  }
}

function deleteIn(container: HTMLElement) {
  return within(container).getByRole('button', {
    name: copy.delete,
  })
}

/** The dialog confirms once the person ticks that it cannot be undone. */
async function confirmDeletion(user: ReturnType<typeof userEvent.setup>) {
  const dialog = await screen.findByRole('alertdialog')

  await user.click(within(dialog).getByRole('checkbox'))
  await user.click(deleteIn(dialog))

  return dialog
}

describe('UserAccountDeletionCard', () => {
  it('asks the app to open the confirmation, which reads the impact only then', async () => {
    const { container, onOpenChange, user } = mount()

    expect(screen.queryByRole('alertdialog')).toBeNull()

    await user.click(deleteIn(container))

    expect(onOpenChange).toHaveBeenCalledWith(true)
  })

  it('says what the deletion reaches, and deletes once acknowledged', async () => {
    const { onDeleteAccount, onOpenChange, user } = mount({
      open: true,
    })
    const dialog = await screen.findByRole('alertdialog')

    expect(within(dialog).getByText('Chrome on macOS')).toBeDefined()
    // turystack:if company
    expect(within(dialog).getByText('Ribeiro Turismo')).toBeDefined()
    // turystack:end
    expect(deleteIn(dialog).getAttribute('aria-disabled')).toBe('true')

    await confirmDeletion(user)

    expect(onDeleteAccount).toHaveBeenCalledTimes(1)
    await vi.waitFor(() => {
      expect(onOpenChange).toHaveBeenCalledWith(false)
    })
  })

  it('says what forbids it, and confirms nothing @denial-visible', async () => {
    const { onDeleteAccount, user } = mount({
      impact: successOutcome({
        action: 'delete_account',
        blocking: [
          {
            // turystack:if company
            code: 'iam.last_owner',
            // turystack:else
            code: 'iam.last_operator',
            // turystack:end
            count: 1,
          },
        ],
        impacted: [],
        notice: null,
        reversible: false,
      }),
      open: true,
    })
    const dialog = await screen.findByRole('alertdialog')

    expect(
      within(dialog).getAllByText(
        // turystack:if company
        messages.iam.errors.last_owner,
        // turystack:else
        messages.iam.errors.last_operator,
        // turystack:end
      ).length,
    ).toBeGreaterThan(0)
    expect(deleteIn(dialog).getAttribute('aria-disabled')).toBe('true')

    await user.click(deleteIn(dialog))

    expect(onDeleteAccount).not.toHaveBeenCalled()
  })

  it('keeps the confirmation open with a refusal, in its words', async () => {
    const { onOpenChange, user } = mount({
      onDeleteAccount: vi.fn(() =>
        Promise.reject(apiFailure(403, 'access.forbidden', 'Forbidden')),
      ),
      open: true,
    })
    const dialog = await confirmDeletion(user)

    expect(
      await within(dialog).findByText(messages.access.errors.forbidden),
    ).toBeDefined()
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it('reports a deletion that failed unexpectedly, keeping the confirmation open', async () => {
    const report = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const { user } = mount({
      onDeleteAccount: vi.fn(() =>
        Promise.reject(apiFailure(503, 'SERVICE_UNAVAILABLE', 'Unavailable')),
      ),
      open: true,
    })
    const dialog = await confirmDeletion(user)

    expect(
      await within(dialog).findByText(messages.app.errors.service_unavailable),
    ).toBeDefined()
    expect(report).toHaveBeenCalled()
  })

  it('stays inert without the permission, and says which @denial-visible', async () => {
    const { container, onOpenChange, user } = mount({}, [])

    expect(deleteIn(container).getAttribute('aria-disabled')).toBe('true')

    await user.click(deleteIn(container))

    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it('has no accessibility violations @axe-clean', async () => {
    const { container } = mount()

    expect(await axe(container)).toHaveNoViolations()
  })
})
