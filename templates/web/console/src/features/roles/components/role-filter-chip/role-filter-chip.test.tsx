import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { useComponentMessages } from '@turystack/react-i18n'
import {
  renderHookWithProviders,
  renderWithProviders,
} from '@turystack/react-testing'
import { FilterBar, type PermissionId } from '@turystack/react-ui'

import { makeRole, pageOf } from '@/support/test/fixtures/organization'

import { RoleFilterChip } from './role-filter-chip'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { listRoles } from '@/~sdk/role/list-roles'
import messages from '@/i18n/__BASE_LOCALE__/index'

const READ: PermissionId[] = [
  'console:role.read',
]

const roles = vi.fn()

answerWith(listRoles, roles)

const SUPPORT = 'rol_00UTbRs5p02uEFy1uVYxgJBg'

function mount(value?: string, permissions = READ) {
  const onChange = vi.fn()

  roles.mockResolvedValue(
    pageOf([
      makeRole(),
    ]),
  )
  renderWithProviders(
    <FilterBar>
      <RoleFilterChip onSelectionChange={onChange} selection={value} />
    </FilterBar>,
    {
      permissions,
    },
  )

  return onChange
}

describe('RoleFilterChip', () => {
  it('names the roles chosen, and removes them', async () => {
    const onChange = mount(SUPPORT)

    expect(await screen.findByText('Support')).toBeDefined()

    const labels = renderHookWithProviders(() => useComponentMessages()).result
      .current

    await userEvent.setup().click(
      screen.getByRole('button', {
        name: labels.filterChip.remove(messages.iam.roles.filterLabel),
      }),
    )

    expect(onChange).toHaveBeenCalledWith(undefined)
  })

  it('is inert, and asks for no role, without the permission @denial-visible', async () => {
    roles.mockClear()
    mount(undefined, [])

    await userEvent.setup().click(
      screen.getByRole('button', {
        name: new RegExp(messages.iam.roles.filterLabel, 'u'),
      }),
    )

    expect(screen.queryByRole('checkbox')).toBeNull()
    expect(roles).not.toHaveBeenCalled()
  })

  it('is still removed, named by its id, when the address brought it to who cannot read a role', async () => {
    roles.mockClear()

    const onChange = mount(SUPPORT, [])
    const labels = renderHookWithProviders(() => useComponentMessages()).result
      .current

    expect(screen.getByText(SUPPORT)).toBeDefined()

    await userEvent.setup().click(
      screen.getByRole('button', {
        name: labels.filterChip.remove(messages.iam.roles.filterLabel),
      }),
    )

    expect(onChange).toHaveBeenCalledWith(undefined)
    expect(roles).not.toHaveBeenCalled()
  })

  it('writes the roles picked with the list codec', async () => {
    const onChange = mount()
    const user = userEvent.setup()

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

    expect(onChange).toHaveBeenCalledWith(SUPPORT)
  })
})
