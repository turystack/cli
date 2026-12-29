import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { axe } from 'vitest-axe'

import { renderWithProviders } from '@turystack/react-testing'

import { makePermission, makeRole } from '@/support/test/fixtures/platform'

import { RoleDetails } from './role-details'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { listPermissions } from '@/~sdk/permission/list-permissions'
import messages from '@/i18n/__BASE_LOCALE__/index'

answerWith(listPermissions, () =>
  Promise.resolve({
    data: [
      makePermission(),
    ],
  }),
)

const copy = messages.iam.roles

describe('RoleDetails', () => {
  it('shows an exclusive role with its organization and what it grants, and nothing to do', async () => {
    renderWithProviders(
      <RoleDetails
        role={makeRole({
          kind: 'organization',
          organization: {
            name: 'Acme Viagens',
            organization_id: 'org_00UTbS6uO030GzsnP45TGzmy',
          },
        })}
      />,
    )

    expect(
      await screen.findByText(
        messages.iam.shippedPermissions.console.member.read.title,
      ),
    ).toBeDefined()
    expect(screen.getByText(copy.exclusiveRole)).toBeDefined()
    expect(screen.getByText('Acme Viagens')).toBeDefined()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('has no accessibility violations @axe-clean', async () => {
    const { container } = renderWithProviders(<RoleDetails role={makeRole()} />)

    await screen.findByText(
      messages.iam.shippedPermissions.console.member.read.title,
    )

    expect(await axe(container)).toHaveNoViolations()
  })
})
