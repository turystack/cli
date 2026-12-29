import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import type { PermissionId } from '@turystack/react-ui'

import { InviteAction } from './invite-action'
import messages from '@/i18n/__BASE_LOCALE__/index'
import { renderWithProviders } from '@turystack/react-testing'

const copy = messages.iam.invitations

function mount(permissions: PermissionId[] = []) {
  const onInvite = vi.fn()

  renderWithProviders(<InviteAction onInvite={onInvite} />, {
    permissions,
  })

  return onInvite
}

describe('the invite action', () => {
  it('keeps inviting on screen, inert, without the permission @denial-visible', () => {
    mount()

    expect(
      screen
        .getByRole('button', {
          name: copy.invite,
        })
        .getAttribute('aria-disabled'),
    ).toBe('true')
  })

  it('asks to invite with the permission', async () => {
    const onInvite = mount([
      'backoffice:member.invite',
    ])

    await userEvent.setup().click(
      screen.getByRole('button', {
        name: copy.invite,
      }),
    )

    expect(onInvite).toHaveBeenCalledTimes(1)
  })
})
