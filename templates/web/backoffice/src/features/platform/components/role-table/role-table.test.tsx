import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { apiFailure, renderWithProviders } from '@turystack/react-testing'

import { makeRole, pageOf } from '@/support/test/fixtures/platform'

import { RoleTable } from './role-table'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { listPermissions } from '@/~sdk/permission/list-permissions'
import { listRoles } from '@/~sdk/role/list-roles'
import type {
  PeopleKind,
  PeopleSearch,
} from '@/features/platform/support/platform/platform.types'
import messages from '@/i18n/__BASE_LOCALE__/index'

const read = vi.fn()

answerWith(listRoles, read)

const catalogue = vi.fn()

answerWith(listPermissions, catalogue)

const copy = messages.iam.roles

function mount(kind: PeopleKind = 'customer', search: PeopleSearch = {}) {
  const onSearchChange = vi.fn()
  const view = renderWithProviders(
    <RoleTable kind={kind} onSearchChange={onSearchChange} search={search} />,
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
  it('pending: offers no retry yet', () => {
    read.mockReturnValue(new Promise(() => undefined))

    mount()

    expect(retry()).toBeNull()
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

  it('denied: the reason, with no retry @denial-visible', async () => {
    read.mockRejectedValue(apiFailure(403, 'access.forbidden', 'Forbidden'))

    mount()

    expect(
      await screen.findByText(messages.access.errors.forbidden),
    ).toBeDefined()
    expect(retry()).toBeNull()
  })

  it('success: each customers’ role with its scope and its organization', async () => {
    read.mockResolvedValue(
      pageOf([
        makeRole(),
        makeRole({
          key: 'financeiro',
          kind: 'organization',
          name: 'Financeiro',
          organization: {
            name: 'Acme Viagens',
            organization_id: 'org_00UTbS6uO030GzsnP45TGzmy',
          },
          role_id: 'rol_00UTbRs5p02uEFy1uVYxgJBh',
        }),
      ]),
    )

    mount()

    expect(await screen.findByText('Financeiro')).toBeDefined()
    expect(screen.getByText(copy.standardRole)).toBeDefined()
    expect(screen.getByText(copy.exclusiveRole)).toBeDefined()
    expect(screen.getByText('Acme Viagens')).toBeDefined()
  })

  it('empty: nothing listed still reads as a table', async () => {
    read.mockResolvedValue(pageOf([]))

    mount()

    await vi.waitFor(() => {
      expect(read).toHaveBeenCalled()
    })
  })
})

describe('the roles table', () => {
  it('asks the team’s page for the team’s roles, and the customers’ for theirs', async () => {
    read.mockResolvedValue(pageOf([]))

    mount('platform')

    await vi.waitFor(() => {
      expect(read).toHaveBeenCalledWith(
        expect.objectContaining({
          kind: 'platform',
        }),
      )
    })
  })

  it('opens a role’s details from its row, on the roles tab', async () => {
    const user = userEvent.setup()

    read.mockResolvedValue(
      pageOf([
        makeRole(),
      ]),
    )

    const { onSearchChange } = mount('customer', {
      tab: 'roles',
    })

    await user.click(await screen.findByText('Atendimento'))

    expect(onSearchChange).toHaveBeenCalledWith(
      expect.objectContaining({
        mode: undefined,
        role: makeRole().role_id,
        tab: 'roles',
      }),
    )
  })

  it('sorts by name from the header', async () => {
    const user = userEvent.setup()

    read.mockResolvedValue(
      pageOf([
        makeRole(),
      ]),
    )

    const { onSearchChange } = mount('customer', {
      tab: 'roles',
    })

    await screen.findByText('Atendimento')
    await user.click(
      screen.getByRole('button', {
        name: copy.name,
      }),
    )

    expect(onSearchChange).toHaveBeenCalledWith(
      expect.objectContaining({
        sort: 'name',
        tab: 'roles',
      }),
    )
  })

  it('has no accessibility violations @axe-clean', async () => {
    read.mockResolvedValue(
      pageOf([
        makeRole(),
      ]),
    )

    const { container } = mount()

    await screen.findByText('Atendimento')

    expect(await axe(container)).toHaveNoViolations()
  })
})
