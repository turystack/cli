import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import type { PermissionId } from '@turystack/react-ui'

import { Page } from '@turystack/react-ui'

import { RolesPageHeader } from './roles-page-header'
import messages from '@/i18n/__BASE_LOCALE__/index'
import { renderWithProviders } from '@turystack/react-testing'

const copy = messages.iam.roles

function mount(permissions: PermissionId[] = []) {
  const onCreate = vi.fn()

  renderWithProviders(
    <Page>
      <RolesPageHeader onCreate={onCreate} />
    </Page>,
    {
      permissions,
    },
  )

  return onCreate
}

describe('the roles page header', () => {
  it('names the page', () => {
    mount()

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: copy.title,
      }),
    ).toBeDefined()
  })

  it('keeps "New role" on screen, inert, without the permission @denial-visible', () => {
    mount()

    expect(
      screen
        .getByRole('button', {
          name: copy.new,
        })
        .getAttribute('aria-disabled'),
    ).toBe('true')
  })

  it('asks for a new role with the permission', async () => {
    const onCreate = mount([
      'backoffice:role.create',
    ])

    await userEvent.setup().click(
      screen.getByRole('button', {
        name: copy.new,
      }),
    )

    expect(onCreate).toHaveBeenCalledTimes(1)
  })
})
