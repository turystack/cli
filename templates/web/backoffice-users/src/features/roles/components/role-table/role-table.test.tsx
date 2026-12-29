import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { useComponentMessages } from '@turystack/react-i18n'
import {
  apiFailure,
  renderHookWithProviders,
  renderWithProviders,
} from '@turystack/react-testing'
import type { PermissionId } from '@turystack/react-ui'

import { makeRole, pageOf, refused } from '@/support/test/fixtures/team'

import { RoleTable } from './role-table'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { listPermissions } from '@/~sdk/permission/list-permissions'
import { listRoles } from '@/~sdk/role/list-roles'
import { EDIT_ROLE } from '@/features/roles/support/roles/roles.constants'
import messages from '@/i18n/__BASE_LOCALE__/index'

const read = vi.fn()

answerWith(listRoles, read)

const catalogue = vi.fn()

answerWith(listPermissions, catalogue)

const copy = messages.iam.roles

function mount(
  search: {
    search?: string
  } = {},
  permissions?: PermissionId[],
) {
  const onSearchChange = vi.fn()
  const view = renderWithProviders(
    <RoleTable onSearchChange={onSearchChange} search={search} />,
    {
      permissions,
    },
  )

  return {
    ...view,
    onSearchChange,
  }
}

function retry() {
  return screen.queryByRole('button', {
    name: messages.app.actions.tryAgain,
  })
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  catalogue.mockResolvedValue({
    data: [],
  })
})

describe('the outcomes of the roles read @five-outcomes', () => {
  it('pending: no retry yet', () => {
    read.mockReturnValue(new Promise(() => undefined))

    mount()

    expect(retry()).toBeNull()
  })

  it('empty: never a failure', async () => {
    read.mockResolvedValue(pageOf([]))

    mount()

    expect(await screen.findByRole('table')).toBeDefined()
    expect(screen.queryByText(messages.app.readFailed)).toBeNull()
  })

  it('error: the refusal in its words, with a retry', async () => {
    read.mockRejectedValue(
      apiFailure(503, 'SERVICE_UNAVAILABLE', 'Service Unavailable'),
    )

    mount()

    expect(
      await screen.findByText(messages.app.errors.service_unavailable),
    ).toBeDefined()
    expect(retry()).not.toBeNull()
  })

  it('denied: the reason in place of the rows, with no retry @denial-visible', async () => {
    read.mockRejectedValue(apiFailure(403, 'access.forbidden', 'Forbidden'))

    mount()

    expect(
      await screen.findByText(messages.access.errors.forbidden),
    ).toBeDefined()
    expect(retry()).toBeNull()
  })

  it('success: each role, who it is for, and how much it grants', async () => {
    read.mockResolvedValue(
      pageOf([
        makeRole(),
        makeRole({
          can: {
            delete: refused('iam.role_not_editable'),
            update: refused('iam.role_not_editable'),
          },
          audience: 'customer',
          key: 'customer',
          name: 'Customer',
          role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
        }),
      ]),
    )

    mount()

    expect(await screen.findByText('Support')).toBeDefined()
    // turystack:if localized_content
    expect(screen.getByText('Customer')).toBeDefined()
    // turystack:else
    expect(screen.getByText(messages.iam.shippedRoles.customer.name)).toBeDefined()
    // turystack:end
    // turystack:if !localized_content
    expect(
      screen.getByText(messages.iam.shippedRoles.customer.description),
    ).toBeDefined()
    // turystack:end
    expect(screen.getByText(copy.audiences.platform)).toBeDefined()
    expect(screen.getByText(copy.audiences.customer)).toBeDefined()
  })
})

describe('the role table', () => {
  it('opens a clicked row’s details at the address, never its form', async () => {
    const user = userEvent.setup()

    read.mockResolvedValue(
      pageOf([
        makeRole(),
      ]),
    )

    const { onSearchChange } = mount()

    await user.click(await screen.findByText('Support'))

    expect(onSearchChange).toHaveBeenCalledWith({
      mode: undefined,
      role: 'rol_00UTbRs5p02uEFy1uVYxgJBg',
    })
  })

  it('opens the form at the address from the row’s Edit', async () => {
    const user = userEvent.setup()

    read.mockResolvedValue(
      pageOf([
        makeRole(),
      ]),
    )

    const { onSearchChange } = mount({}, [
      'backoffice:role.update',
    ])

    await user.click(
      await screen.findByRole('button', {
        name: messages.app.actions.optionsOf.replace('{name}', 'Support'),
      }),
    )
    await user.click(
      await screen.findByRole('menuitem', {
        name: copy.edit,
      }),
    )

    expect(onSearchChange).toHaveBeenCalledWith({
      mode: EDIT_ROLE,
      role: 'rol_00UTbRs5p02uEFy1uVYxgJBg',
    })
  })

  it('has no accessibility violations @axe-clean', async () => {
    read.mockResolvedValue(
      pageOf([
        makeRole(),
      ]),
    )

    const { container } = mount()

    await screen.findByText('Support')

    expect(await axe(container)).toHaveNoViolations()
  })
})

describe('searching the roles', () => {
  // turystack:if !localized_content
  it('asks for the shipped role whose words the reader typed, by key, beside the term', async () => {
    const customer = messages.iam.shippedRoles.customer.name

    read.mockResolvedValue(pageOf([]))

    mount({
      search: customer.slice(0, -1),
    })

    await screen.findByRole('table')

    expect(read).toHaveBeenLastCalledWith(
      expect.objectContaining({
        search: customer.slice(0, -1),
        search_key: 'customer',
      }),
    )
  })

  // turystack:end
  // turystack:if localized_content
  it('sends the term as it was typed: the API reads the names in the reader’s language', async () => {
  // turystack:else
  it('sends the term alone when no shipped role reads like it: an own role matches by its name', async () => {
  // turystack:end
    read.mockResolvedValue(pageOf([]))

    mount({
      search: 'Financeiro',
    })

    await screen.findByRole('table')

    expect(read).toHaveBeenLastCalledWith(
      expect.objectContaining({
        search: 'Financeiro',
        // turystack:if !localized_content
        search_key: undefined,
        // turystack:end
      }),
    )
  })
})

describe('moving through the pages', () => {
  it('hands the next page up, to be written into the address', async () => {
    const user = userEvent.setup()
    const next = renderHookWithProviders(() => useComponentMessages()).result
      .current.pagination.next

    read.mockResolvedValue({
      ...pageOf([
        makeRole(),
      ]),
      meta: {
        limit: 10,
        mode: 'page',
        page: 1,
        total_items: 20,
        total_pages: 2,
      },
    })
    const { onSearchChange } = mount()

    await user.click(
      await screen.findByRole('button', {
        name: next,
      }),
    )

    expect(onSearchChange).toHaveBeenCalledWith(
      expect.objectContaining({
        page: '2',
      }),
    )
  })
})
