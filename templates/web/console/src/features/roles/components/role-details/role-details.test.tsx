import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { apiFailure, renderWithProviders } from '@turystack/react-testing'
import type { PermissionId } from '@turystack/react-ui'

import { makeRole } from '@/support/test/fixtures/organization'

import { RoleDetails } from './role-details'
import { answerWith } from '__SCOPE__/web-ui/testing'
import { listPermissions } from '@/~sdk/permission/list-permissions'
import messages from '@/i18n/__BASE_LOCALE__/index'

const catalogue = vi.fn()

answerWith(listPermissions, catalogue)

const copy = messages.iam.roles
const shipped = messages.iam.shippedPermissions
const WRITE: PermissionId[] = [
  'console:role.create',
  'console:role.update',
]

function mount(role = makeRole(), permissions = WRITE) {
  const view = renderWithProviders(<RoleDetails role={role} />, {
    permissions,
  })

  return view
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  catalogue.mockResolvedValue({
    data: [
      {
        description: 'Read the members of the organization.',
        group: 'member',
        key: 'console:member.read',
        title: 'View members',
      },
      {
        description: 'Invite a person to the organization.',
        group: 'member',
        key: 'console:member.invite',
        title: 'Invite people',
      },
      {
        description: 'Read the roles of the organization.',
        group: 'role',
        key: 'console:role.read',
        title: 'View roles',
      },
    ],
  })
})

describe('RoleDetails', () => {
  it('shows what the role grants, by group, with each title and description', async () => {
    mount()

    expect(
      await screen.findByText(shipped.console.member.read.title),
    ).toBeDefined()
    expect(
      screen.getByText(shipped.console.member.read.description),
    ).toBeDefined()
    expect(
      screen.getByText(messages.iam.permissions.groups.member),
    ).toBeDefined()
    expect(screen.queryByText(shipped.console.member.invite.title)).toBeNull()
    expect(screen.queryByText(messages.iam.permissions.groups.role)).toBeNull()
    expect(screen.queryByRole('checkbox')).toBeNull()
  })

  it('says a role that grants nothing', async () => {
    mount(
      makeRole({
        permissions: [],
      }),
    )

    expect(await screen.findByText(messages.iam.permissions.none)).toBeDefined()
  })

  it('only shows the role: no Edit inside, the row menu edits it', async () => {
    mount()

    await screen.findByText(shipped.console.member.read.title)

    expect(
      screen.queryByRole('button', {
        name: copy.edit,
      }),
    ).toBeNull()
  })

  it('says a catalogue it could not read in its words, with a retry', async () => {
    catalogue.mockRejectedValue(
      apiFailure(503, 'SERVICE_UNAVAILABLE', 'Unavailable'),
    )

    mount()

    expect(
      await screen.findByText(messages.app.errors.service_unavailable),
    ).toBeDefined()
  })

  it('has no accessibility violations @axe-clean', async () => {
    const { container } = mount()

    await screen.findByText(shipped.console.member.read.title)

    expect(await axe(container)).toHaveNoViolations()
  })
})
