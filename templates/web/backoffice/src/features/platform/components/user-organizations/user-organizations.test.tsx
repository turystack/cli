import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { axe } from 'vitest-axe'

import { UserOrganizations } from './user-organizations'
import messages from '@/i18n/__BASE_LOCALE__/index'
import { makeListedMembership } from '@/support/test/fixtures/platform'
import { renderWithProviders } from '@turystack/react-testing'

const NAMES = [
  'Acme Viagens',
  'Ribeiro Turismo',
  'Litoral Passeios',
  'Serra Aventuras',
]

function memberships(count: number) {
  return NAMES.slice(0, count).map((name, index) =>
    makeListedMembership({
      membership_id: `mbr_${String(index).padStart(24, '0')}`,
      name,
      organization_id: `org_${String(index).padStart(24, '0')}`,
    }),
  )
}

describe('the organizations of a person', () => {
  it('names up to two organizations, with nothing more to show', () => {
    renderWithProviders(<UserOrganizations memberships={memberships(2)} />)

    expect(screen.getByText('Acme Viagens, Ribeiro Turismo')).toBeDefined()
    expect(screen.queryByText(/^\+/u)).toBeNull()
  })

  it('counts the rest, and names them in the tooltip', async () => {
    const user = userEvent.setup()

    renderWithProviders(<UserOrganizations memberships={memberships(4)} />)

    const more = screen.getByText('+2')

    await user.hover(more)

    expect(
      (await screen.findAllByText('Litoral Passeios, Serra Aventuras')).length,
    ).toBeGreaterThan(0)
    expect(messages.iam.people.moreOrganizations).toContain('+')
  })

  it('has no accessibility violations @axe-clean', async () => {
    const { container } = renderWithProviders(
      <UserOrganizations memberships={memberships(3)} />,
    )

    expect(await axe(container)).toHaveNoViolations()
  })
})
