// turystack:file-if customer_by_team
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithProviders } from '@turystack/react-testing'
import type { PermissionId } from '@turystack/react-ui'

import { UserCreateAction } from './user-create-action'
import messages from '@/i18n/__BASE_LOCALE__/index'

const copy = messages.iam.people.newCustomer

function mount(permissions: PermissionId[] = []) {
  const onCreate = vi.fn()

  renderWithProviders(<UserCreateAction onCreate={onCreate} />, {
    permissions,
  })

  return onCreate
}

describe('UserCreateAction', () => {
  it('stays on screen, inert, without the permission @denial-visible', () => {
    mount()

    expect(
      screen
        .getByRole('button', {
          name: copy.action,
        })
        .getAttribute('aria-disabled'),
    ).toBe('true')
  })

  it('asks to register with the permission', async () => {
    const onCreate = mount([
      'backoffice:user.create',
    ])

    await userEvent.setup().click(
      screen.getByRole('button', {
        name: copy.action,
      }),
    )

    expect(onCreate).toHaveBeenCalledTimes(1)
  })
})
