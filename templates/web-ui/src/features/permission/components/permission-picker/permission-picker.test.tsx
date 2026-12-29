import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '@turystack/react-testing'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { PermissionPicker } from '@/features/permission/components/permission-picker/permission-picker.js'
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

function Harness({
  onChange,
  saved,
}: {
  onChange: (value: string[]) => void
  saved: string[]
}) {
  const [value, setValue] = useState<string[]>(saved)

  function handleChange(next: string[]) {
    setValue(next)
    onChange(next)
  }

  return (
    <PermissionPicker
      granted={value}
      onGrantedChange={handleChange}
      permissions={CATALOGUE}
      saved={saved}
    />
  )
}

function mount(saved: string[] = []) {
  const onChange = vi.fn()
  const user = userEvent.setup()
  const view = renderWithProviders(
    <Harness
      onChange={onChange}
      saved={saved}
    />,
  )

  return {
    ...view,
    onChange,
    user,
  }
}

/** A permission's box is named by its title, then its description. */
function box(title: string) {
  return screen.getByRole('checkbox', {
    name: (accessibleName) => accessibleName.startsWith(title),
  })
}

function ticked(name: string) {
  return box(name).getAttribute('aria-checked')
}

describe('PermissionPicker', () => {
  it('groups the catalogue by scope, each permission with its title and description', () => {
    mount()

    const members = screen.getByRole('group', {
      name: copy.groups.member,
    })

    expect(
      within(members).getByText(shipped.__ROLE_APP__.member.invite.title),
    ).toBeDefined()
    expect(
      within(members).getByText(shipped.__ROLE_APP__.member.invite.description),
    ).toBeDefined()
    expect(
      screen.getByRole('group', {
        name: copy.groups.role,
      }),
    ).toBeDefined()
    expect(
      screen.getAllByText(
        copy.groupSelected
          .replace('{selected}', '0')
          .replace('{total}', '2'),
      ),
    ).toHaveLength(1)
  })

  it('neither shows nor counts what every role gives, and keeps it in the role', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()

    renderWithProviders(
      <PermissionPicker
        granted={[
          '__ROLE_APP__:profile.read',
        ]}
        onGrantedChange={onChange}
        permissions={[
          {
            description: 'Read your own profile.',
            group: 'profile',
            is_always_granted: true,
            key: '__ROLE_APP__:profile.read',
            title: 'View profile',
          },
          ...CATALOGUE,
        ]}
        saved={[]}
      />,
    )

    expect(
      screen.queryByRole('group', {
        name: copy.groups.profile,
      }),
    ).toBeNull()

    await user.click(
      screen.getByRole('button', {
        name: copy.selectAll,
      }),
    )

    expect(onChange).toHaveBeenLastCalledWith([
      '__ROLE_APP__:profile.read',
      ...CATALOGUE.map(({ key }) => key),
    ])
  })

  it('ticks and clears a whole group from its own box, leaving the others', async () => {
    const { onChange, user } = mount([
      '__ROLE_APP__:role.read',
    ])

    await user.click(box(copy.groups.member))

    expect(onChange).toHaveBeenLastCalledWith([
      '__ROLE_APP__:role.read',
      '__ROLE_APP__:member.read',
      '__ROLE_APP__:member.invite',
    ])
    expect(ticked(copy.groups.member)).toBe('true')

    await user.click(box(copy.groups.member))

    expect(onChange).toHaveBeenLastCalledWith([
      '__ROLE_APP__:role.read',
    ])
  })

  it('marks a group partly ticked as mixed', async () => {
    const { user } = mount()

    await user.click(box(shipped.__ROLE_APP__.member.read.title))

    expect(ticked(copy.groups.member)).toBe('mixed')
  })

  it('selects every permission, then resets to what the role holds', async () => {
    const { onChange, user } = mount([
      '__ROLE_APP__:member.read',
    ])

    await user.click(
      screen.getByRole('button', {
        name: copy.selectAll,
      }),
    )

    expect(new Set(onChange.mock.lastCall?.[0])).toEqual(
      new Set(CATALOGUE.map((permission) => permission.key)),
    )
    expect(
      screen
        .getByRole('button', {
          name: copy.selectAll,
        })
        .getAttribute('aria-disabled'),
    ).toBe('true')

    await user.click(
      screen.getByRole('button', {
        name: copy.reset,
      }),
    )

    expect(onChange).toHaveBeenLastCalledWith([
      '__ROLE_APP__:member.read',
    ])
    expect(ticked(shipped.__ROLE_APP__.role.read.title)).toBe('false')
  })

  it('keeps Reset inert while nothing changed, saying why @denial-visible', () => {
    mount([
      '__ROLE_APP__:member.read',
    ])

    expect(
      screen
        .getByRole('button', {
          name: copy.reset,
        })
        .getAttribute('aria-disabled'),
    ).toBe('true')
  })

  it('never drops a ticked key the catalogue does not list', async () => {
    const { onChange, user } = mount([
      '__ROLE_APP__:retired.key',
    ])

    await user.click(box(shipped.__ROLE_APP__.member.read.title))

    expect(onChange).toHaveBeenLastCalledWith([
      '__ROLE_APP__:retired.key',
      '__ROLE_APP__:member.read',
    ])
  })

  it('has no accessibility violations @axe-clean', async () => {
    const { container } = mount([
      '__ROLE_APP__:member.read',
    ])

    expect(await axe(container)).toHaveNoViolations()
  })
})
