import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { renderWithProviders } from '@turystack/react-testing'
import type { PermissionId } from '@turystack/react-ui'

import { UsersToolbar } from './users-toolbar'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { getOrganization } from '@/~sdk/organization/get-organization'
import messages from '@/i18n/__BASE_LOCALE__/index'

const READ: PermissionId[] = [
  'backoffice:organization.read',
]

const copy = messages.iam.people

const organization = vi.fn()

answerWith(getOrganization, organization)

function mount(search = {}, permissions = READ) {
  const onSearchChange = vi.fn()
  const view = renderWithProviders(
    <UsersToolbar
      onSearchChange={onSearchChange}
      search={search}
    />,
    {
      permissions,
    },
  )

  return {
    ...view,
    onSearchChange,
  }
}

function term() {
  return screen.getByRole('textbox', {
    name: copy.search,
  })
}

describe('the people toolbar', () => {
  it('shows an example of what to type, never the label again (item 12)', () => {
    mount()

    expect(term().getAttribute('placeholder')).toBe(copy.searchPlaceholder)
    expect(copy.searchPlaceholder).not.toBe(copy.search)
    // turystack:if email
    expect(screen.getByText(copy.emailFilter)).toBeDefined()
    // turystack:end
  })

  it('writes the term into the address, from the first page', async () => {
    const user = userEvent.setup()
    const { onSearchChange } = mount({
      page: '2',
    })

    await user.type(term(), 'ana')

    await vi.waitFor(() => {
      expect(onSearchChange).toHaveBeenLastCalledWith({
        page: undefined,
        search: 'ana',
      })
    })
  })

  // turystack:if email
  it('filters by a verified email, and clears it', async () => {
    const user = userEvent.setup()
    const { onSearchChange } = mount({
      page: '2',
    })

    await user.click(
      screen.getByRole('button', {
        name: new RegExp(copy.emailFilter, 'u'),
      }),
    )
    await user.click(
      await screen.findByRole('radio', {
        name: copy.unverified,
      }),
    )

    expect(onSearchChange).toHaveBeenLastCalledWith({
      email_verified: 'false',
      page: undefined,
    })
  })

  it('names the filter applied, and clears it from the bar', async () => {
    const { onSearchChange } = mount({
      email_verified: 'true',
    })

    expect(screen.getByText(copy.verified)).toBeDefined()

    await userEvent.setup().click(screen.getByTestId('filter-bar-clear'))

    expect(onSearchChange).toHaveBeenLastCalledWith({
      email_verified: undefined,
      page: undefined,
    })
  })

  // turystack:end
  it('has no accessibility violations @axe-clean', async () => {
    const { container } = mount()

    expect(await axe(container)).toHaveNoViolations()
  })

  // turystack:if email
  it('names an unverified filter as such', () => {
    mount({
      email_verified: 'false',
    })

    expect(screen.getByText(copy.unverified)).toBeDefined()
  })

  // turystack:end
  it('filters the customers by an organization, named on the chip', async () => {
    organization.mockResolvedValue({
      created_at: '2026-08-12T10:00:00.000Z',
      kind: 'customer',
      name: 'Acme Viagens',
      organization_id: 'org_00UTbS6uO030GzsnP45TGzmy',
      slug: 'acme-viagens',
      status: 'active',
      // turystack:if workspaces
      workspace_mode: 'multi',
      // turystack:end
    })

    mount({
      organization_id: 'org_00UTbS6uO030GzsnP45TGzmy',
    })

    expect(await screen.findByText('Acme Viagens')).toBeDefined()
  })

  it('still removes the organization the address brought, by its id, for who cannot read one', async () => {
    organization.mockClear()

    const { onSearchChange } = mount(
      {
        organization_id: 'org_00UTbS6uO030GzsnP45TGzmy',
      },
      [],
    )

    expect(screen.getByText('org_00UTbS6uO030GzsnP45TGzmy')).toBeDefined()

    await userEvent.setup().click(screen.getByTestId('filter-chip-remove'))

    expect(onSearchChange).toHaveBeenLastCalledWith({
      organization_id: undefined,
      page: undefined,
    })
    expect(organization).not.toHaveBeenCalled()
  })
})
