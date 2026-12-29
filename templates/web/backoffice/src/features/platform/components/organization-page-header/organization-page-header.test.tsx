import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithProviders } from '@turystack/react-testing'
import { Page, type PermissionId } from '@turystack/react-ui'

import { makeOrganization } from '@/support/test/fixtures/platform'

import { OrganizationPageHeader } from './organization-page-header'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { getOrganization } from '@/~sdk/organization/get-organization'
import messages from '@/i18n/__BASE_LOCALE__/index'

const READ: PermissionId[] = [
  'backoffice:organization.read',
]

const read = vi.fn()

answerWith(getOrganization, read)

const copy = messages.iam.organizations

function mount() {
  return renderWithProviders(
    <Page>
      <OrganizationPageHeader
        listHref="/organizations"
        organizationId="org_00UTbS6uO030GzsnP45TGzmy"
      />
    </Page>,
    {
      permissions: READ,
    },
  )
}

describe('OrganizationPageHeader', () => {
  it('holds the place with a neutral title while the organization loads', () => {
    read.mockReturnValue(new Promise(() => undefined))

    mount()

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: copy.detail,
      }),
    ).toBeDefined()
  })

  it('titles the page with its name under its kind, with its chip, and links back to the list', async () => {
    read.mockResolvedValue(makeOrganization())

    mount()

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Ribeiro Turismo',
      }),
    ).toBeDefined()
    expect(
      screen
        .getByRole('link', {
          name: copy.title,
        })
        .getAttribute('href'),
    ).toBe('/organizations')
    expect(screen.getByText(copy.kinds.customer)).toBeDefined()
  })
})
