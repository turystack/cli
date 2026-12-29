import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { renderWithProviders } from '@turystack/react-testing'
import type { PermissionId } from '@turystack/react-ui'

import { makeRole, pageOf } from '@/support/test/fixtures/organization'

import { MembershipToolbar } from './membership-toolbar'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { listRoles } from '@/~sdk/role/list-roles'
import messages from '@/i18n/__BASE_LOCALE__/index'

const READ: PermissionId[] = [
  'console:role.read',
]

const roles = vi.fn()

answerWith(listRoles, roles)

const copy = messages.iam.members

function mount(search = {}) {
  const onSearchChange = vi.fn()

  roles.mockResolvedValue(
    pageOf([
      makeRole(),
    ]),
  )

  const view = renderWithProviders(
    <MembershipToolbar onSearchChange={onSearchChange} search={search} />,
    {
      permissions: READ,
    },
  )

  return {
    ...view,
    onSearchChange,
  }
}

describe('the membership toolbar', () => {
  it('keeps the search open saying what it searches, with the filters under it', () => {
    mount()

    expect(
      screen
        .getByRole('textbox', {
          name: copy.search,
        })
        .getAttribute('placeholder'),
    ).toBe(copy.searchPlaceholder)
    expect(screen.getByText(copy.statusLabel)).toBeDefined()
    expect(screen.getByText(messages.iam.roles.filterLabel)).toBeDefined()
  })

  it('filters by status, back to the first page', async () => {
    const user = userEvent.setup()
    const { onSearchChange } = mount({
      page: '2',
    })

    await user.click(
      screen.getByRole('button', {
        name: new RegExp(copy.statusLabel, 'u'),
      }),
    )
    await user.click(
      await screen.findByRole('checkbox', {
        name: copy.status.suspended,
      }),
    )

    expect(onSearchChange).toHaveBeenCalledWith({
      page: undefined,
      status: 'suspended',
    })
  })

  it('filters by role, and clears every filter', async () => {
    const user = userEvent.setup()
    const { onSearchChange } = mount({
      status: 'active',
    })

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
      status: 'active',
    })

    await user.keyboard('{Escape}')
    await user.click(screen.getByTestId('filter-bar-clear'))

    expect(onSearchChange).toHaveBeenLastCalledWith({
      page: undefined,
      role_id: undefined,
      status: undefined,
    })
  })

  it('searches by the term typed', async () => {
    const { onSearchChange } = mount()

    await userEvent.setup().type(
      screen.getByRole('textbox', {
        name: copy.search,
      }),
      'ana',
    )

    await vi.waitFor(() => {
      expect(onSearchChange).toHaveBeenCalledWith({
        page: undefined,
        search: 'ana',
      })
    })
  })

  it('has no accessibility violations @axe-clean', async () => {
    const { container } = mount()

    expect(await axe(container)).toHaveNoViolations()
  })
})
