import { screen } from '@testing-library/react'
// turystack:if company_invite_only
import userEvent from '@testing-library/user-event'
// turystack:end
import { describe, expect, it } from 'vitest'

import { Page } from '@turystack/react-ui'

import { OrganizationsPageHeader } from './organizations-page-header'
import messages from '@/i18n/__BASE_LOCALE__/index'
import { renderWithProviders } from '@turystack/react-testing'

describe('OrganizationsPageHeader', () => {
  it('titles the page, under the platform', () => {
    renderWithProviders(
      <Page>
        <OrganizationsPageHeader />
      </Page>,
    )

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: messages.iam.organizations.title,
      }),
    ).toBeDefined()
    expect(
      screen.getByText(messages.iam.organizations.description),
    ).toBeDefined()
  })
// turystack:if company_invite_only

  it('opens the form of a new organization', async () => {
    renderWithProviders(
      <Page>
        <OrganizationsPageHeader />
      </Page>,
      {
        permissions: [
          'backoffice:organization.create',
        ],
      },
    )

    await userEvent.setup().click(
      screen.getByRole('button', {
        name: messages.iam.organizations.new,
      }),
    )

    expect(
      await screen.findByText(messages.iam.organizations.newDescription),
    ).toBeDefined()
  })

  it('keeps the button inert without the permission @denial-visible', () => {
    renderWithProviders(
      <Page>
        <OrganizationsPageHeader />
      </Page>,
      {
        permissions: [],
      },
    )

    expect(
      screen
        .getByRole('button', {
          name: messages.iam.organizations.new,
        })
        .getAttribute('aria-disabled'),
    ).toBe('true')
  })
// turystack:end
})
