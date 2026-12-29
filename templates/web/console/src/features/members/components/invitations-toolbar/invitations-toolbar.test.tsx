import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithProviders } from '@turystack/react-testing'
import type { PermissionId } from '@turystack/react-ui'

import { makeRole, pageOf } from '@/support/test/fixtures/organization'

import { InvitationsToolbar } from './invitations-toolbar'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { listRoles } from '@/~sdk/role/list-roles'
import messages from '@/i18n/__BASE_LOCALE__/index'

const READ: PermissionId[] = [
  'console:role.read',
]

const roles = vi.fn()

answerWith(listRoles, roles)

const copy = messages.iam.invitations

function mount(search = {}) {
  const onSearchChange = vi.fn()

  roles.mockResolvedValue(
    pageOf([
      makeRole(),
    ]),
  )
  renderWithProviders(
    <InvitationsToolbar onSearchChange={onSearchChange} search={search} />,
    {
      permissions: READ,
    },
  )

  return onSearchChange
}

describe('the pending invitations toolbar', () => {
  it('keeps the search by email open, with the role filter under it', async () => {
    mount({
      role_id: 'rol_00UTbRs5p02uEFy1uVYxgJBg',
    })

    expect(
      screen
        .getByRole('textbox', {
          name: copy.search,
        })
        .getAttribute('placeholder'),
    ).toBe(copy.searchPlaceholder)
    expect(await screen.findByText('Support')).toBeDefined()
  })

  it('searches by the email typed, and clears the role filter', async () => {
    const user = userEvent.setup()
    const onSearchChange = mount({
      role_id: 'rol_00UTbRs5p02uEFy1uVYxgJBg',
    })

    await user.type(
      screen.getByRole('textbox', {
        name: copy.search,
      }),
      'bia',
    )

    await vi.waitFor(() => {
      expect(onSearchChange).toHaveBeenCalledWith({
        page: undefined,
        role_id: 'rol_00UTbRs5p02uEFy1uVYxgJBg',
        search: 'bia',
      })
    })

    await user.click(screen.getByTestId('filter-bar-clear'))

    expect(onSearchChange).toHaveBeenLastCalledWith({
      page: undefined,
      role_id: undefined,
    })
  })

  it('filters by the role picked', async () => {
    const user = userEvent.setup()
    const onSearchChange = mount()

    await user.click(
      screen.getByRole('button', {
        name: new RegExp(messages.iam.roles.filterLabel, 'u'),
      }),
    )
    await user.click(
      await screen.findByRole('checkbox', {
        name: 'Support',
      }),
    )

    expect(onSearchChange).toHaveBeenCalledWith({
      page: undefined,
      role_id: 'rol_00UTbRs5p02uEFy1uVYxgJBg',
    })
  })
})
