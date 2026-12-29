import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { useComponentMessages } from '@turystack/react-i18n'
import {
  renderHookWithProviders,
  renderWithProviders,
} from '@turystack/react-testing'
import type { PermissionId } from '@turystack/react-ui'

import { answerWith } from '__SCOPE__/web-ui/testing'

import { getOrganization } from '@/~sdk/organization/get-organization'
import { listOrganizations } from '@/~sdk/organization/list-organizations'
import messages from '@/i18n/__BASE_LOCALE__/index'
import { makeOrganization, pageOf } from '@/support/test/fixtures/platform'

import { HistoryOrganizationFilterChip } from './history-organization-filter-chip'

const READ: PermissionId[] = [
  'backoffice:organization.read',
]

const copy = messages.audit
const ORGANIZATION = makeOrganization({
  name: 'Acme Viagens',
})

const organization = vi.fn(() => Promise.resolve(ORGANIZATION))

answerWith(getOrganization, organization)
answerWith(listOrganizations, () =>
  Promise.resolve(
    pageOf([
      ORGANIZATION,
    ]),
  ),
)

function mount(selection?: string, permissions = READ) {
  const onSelectionChange = vi.fn()
  const view = renderWithProviders(
    <HistoryOrganizationFilterChip
      onSelectionChange={onSelectionChange}
      selection={selection}
    />,
    {
      permissions,
    },
  )

  return {
    ...view,
    onSelectionChange,
  }
}

describe('HistoryOrganizationFilterChip', () => {
  it('hands the organization picked up', async () => {
    const user = userEvent.setup()
    const { onSelectionChange } = mount()

    await user.click(
      screen.getByRole('button', {
        name: new RegExp(copy.organization, 'u'),
      }),
    )
    await user.click(
      await screen.findByRole('combobox', {
        name: copy.organization,
      }),
    )
    await user.click(await screen.findByText('Acme Viagens'))

    expect(onSelectionChange).toHaveBeenCalledWith(
      ORGANIZATION.organization_id,
    )
  })

  it('names the organization of the address, and removes it', async () => {
    const user = userEvent.setup()
    const { onSelectionChange } = mount(ORGANIZATION.organization_id)
    const labels = renderHookWithProviders(() => useComponentMessages()).result
      .current

    expect(await screen.findByText('Acme Viagens')).toBeDefined()

    await user.click(
      screen.getByRole('button', {
        name: labels.filterChip.remove(copy.organization),
      }),
    )

    expect(onSelectionChange).toHaveBeenCalledWith(undefined)
  })

  it('is still removed, named by its id, when the address brought it to who cannot read one', async () => {
    organization.mockClear()

    const { onSelectionChange } = mount(ORGANIZATION.organization_id, [])
    const labels = renderHookWithProviders(() => useComponentMessages()).result
      .current

    expect(screen.getByText(ORGANIZATION.organization_id)).toBeDefined()

    await userEvent.setup().click(
      screen.getByRole('button', {
        name: labels.filterChip.remove(copy.organization),
      }),
    )

    expect(onSelectionChange).toHaveBeenCalledWith(undefined)
    expect(organization).not.toHaveBeenCalled()
  })

  it('has no accessibility violations @axe-clean', async () => {
    const { container } = mount()

    expect(await axe(container)).toHaveNoViolations()
  })
})
