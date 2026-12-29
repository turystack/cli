import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { renderWithProviders } from '@turystack/react-testing'
import type { PermissionId } from '@turystack/react-ui'

import { makeOrganization, pageOf } from '@/support/test/fixtures/platform'

import { OrganizationSelect } from './organization-select'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { listOrganizations } from '@/~sdk/organization/list-organizations'
import messages from '@/i18n/__BASE_LOCALE__/index'

const READ: PermissionId[] = [
  'backoffice:organization.read',
]

const read = vi.fn()

answerWith(listOrganizations, read)

function mount(permissions = READ) {
  const onChange = vi.fn()

  renderWithProviders(
    <OrganizationSelect
      ariaLabel="Organização"
      onChange={onChange}
      placeholder="Escolha a organização"
      value={null}
    />,
    {
      permissions,
    },
  )

  return onChange
}

describe('the customer organization select', () => {
  it('lists only the customers, and hands the one picked up', async () => {
    const user = userEvent.setup()

    read.mockResolvedValue(
      pageOf([
        makeOrganization({
          name: 'Acme Viagens',
        }),
      ]),
    )

    const onChange = mount()

    await user.click(
      screen.getByRole('combobox', {
        name: 'Organização',
      }),
    )
    await user.click(await screen.findByText('Acme Viagens'))

    expect(read).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'customer',
      }),
    )
    expect(onChange).toHaveBeenCalledWith('org_00UTbS6uO030GzsnP45TGzmy')
  })

  it('says why, and asks for no organization, without the permission @denial-visible', async () => {
    read.mockClear()
    mount([])

    await userEvent.setup().click(
      screen.getByRole('combobox', {
        name: 'Organização',
      }),
    )

    expect(
      await screen.findByText(messages.iam.permissions.denied.replace('{permission}', messages.iam.shippedPermissions.backoffice.organization.read.title)),
    ).toBeDefined()
    expect(read).not.toHaveBeenCalled()
  })

  it('has no accessibility violations @axe-clean', async () => {
    read.mockResolvedValue(pageOf([]))

    const { container } = renderWithProviders(
      <OrganizationSelect
        ariaLabel="Organização"
        onChange={vi.fn()}
        placeholder="Escolha a organização"
        value={null}
      />,
      {
        permissions: READ,
      },
    )

    expect(await axe(container)).toHaveNoViolations()
  })
})
