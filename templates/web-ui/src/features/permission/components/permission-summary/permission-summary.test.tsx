import { screen } from '@testing-library/react'
import { renderWithProviders } from '@turystack/react-testing'
import { describe, expect, it } from 'vitest'
import { axe } from 'vitest-axe'

import { PermissionSummary } from '@/features/permission/components/permission-summary/permission-summary.js'
import type { BasePermission } from '@/register.js'
import { messages } from '@/support/test/messages.js'

const copy = messages.iam.permissions
const shipped = messages.iam.shippedPermissions

const CATALOGUE: BasePermission[] = [
  {
    description: 'Read the members.',
    group: 'member',
    key: '__ROLE_APP__:member.read',
    title: 'View members',
  },
  {
    description: 'Invite a person.',
    group: 'member',
    key: '__ROLE_APP__:member.invite',
    title: 'Invite people',
  },
  {
    description: 'Read the roles.',
    group: 'role',
    key: '__ROLE_APP__:role.read',
    title: 'View roles',
  },
]

describe('PermissionSummary', () => {
  it('reads back what a role grants, by group, with how much of each group', () => {
    renderWithProviders(
      <PermissionSummary
        granted={[
          '__ROLE_APP__:member.invite',
        ]}
        permissions={CATALOGUE}
      />,
    )

    expect(screen.getByText(copy.groups.member)).toBeDefined()
    expect(
      screen.getByText(
        copy.groupSelected
          .replace('{selected}', '1')
          .replace('{total}', '2'),
      ),
    ).toBeDefined()
    expect(screen.getByText(shipped.__ROLE_APP__.member.invite.title)).toBeDefined()
    expect(
      screen.getByText(shipped.__ROLE_APP__.member.invite.description),
    ).toBeDefined()
    expect(screen.queryByText(shipped.__ROLE_APP__.member.read.title)).toBeNull()
    expect(screen.queryByText(copy.groups.role)).toBeNull()
  })

  it('says a role that grants nothing', () => {
    renderWithProviders(
      <PermissionSummary
        granted={[]}
        permissions={CATALOGUE}
      />,
    )

    expect(screen.getByText(copy.none)).toBeDefined()
  })

  it('has no accessibility violations @axe-clean', async () => {
    const { container } = renderWithProviders(
      <PermissionSummary
        granted={[
          '__ROLE_APP__:member.read',
          '__ROLE_APP__:role.read',
        ]}
        permissions={CATALOGUE}
      />,
    )

    expect(await axe(container)).toHaveNoViolations()
  })
})
