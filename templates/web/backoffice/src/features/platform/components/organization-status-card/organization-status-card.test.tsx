import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import { renderWithProviders } from '@turystack/react-testing'

import { makeOrganization } from '@/support/test/fixtures/platform'

import { OrganizationStatusCard } from './organization-status-card'
import messages from '@/i18n/__BASE_LOCALE__/index'

const copy = messages.iam.organizations

describe('OrganizationStatusCard', () => {
  it('says an active organization works, and since when', () => {
    renderWithProviders(
      <OrganizationStatusCard organization={makeOrganization()} />,
    )

    expect(screen.getByText(copy.activeTitle)).toBeDefined()
    expect(screen.getByText(new RegExp(copy.activeSince, 'u'))).toBeDefined()
  })

  it('says a suspended one is closed to everyone in it', () => {
    renderWithProviders(
      <OrganizationStatusCard
        organization={makeOrganization({
          status: 'suspended',
        })}
      />,
    )

    expect(screen.getByText(copy.suspendedDescription)).toBeDefined()
    expect(
      screen.getByRole('button', {
        name: copy.reinstate,
      }),
    ).toBeDefined()
  })

  it('asks before suspending an active one', async () => {
    renderWithProviders(
      <OrganizationStatusCard organization={makeOrganization()} />,
      {
        permissions: [
          'backoffice:organization.suspend',
        ],
      },
    )

    await userEvent.setup().click(
      screen.getByRole('button', {
        name: copy.suspend,
      }),
    )

    expect(await screen.findByRole('alertdialog')).toBeDefined()
  })

  it('keeps suspending inert without the permission @denial-visible', () => {
    renderWithProviders(
      <OrganizationStatusCard organization={makeOrganization()} />,
      {
        permissions: [],
      },
    )

    expect(
      screen
        .getByRole('button', {
          name: copy.suspend,
        })
        .getAttribute('aria-disabled'),
    ).toBe('true')
  })

  it('never offers to suspend the platform’s own organization @denial-visible', () => {
    const organization = makeOrganization()

    renderWithProviders(
      <OrganizationStatusCard
        organization={{
          ...organization,
          can: {
            ...organization.can,
            suspend: {
              allowed: false,
              reason: 'iam.platform_always_active',
            },
          },
          kind: 'platform',
        }}
      />,
    )

    expect(screen.getByText(copy.activeTitle)).toBeDefined()
    expect(
      screen.queryByRole('button', {
        name: copy.suspend,
      }),
    ).toBeNull()
  })
})
