import { describe, expect, it } from 'vitest'

import { renderHookWithProviders } from '@turystack/react-testing'

import { usePermissionText } from '@/hooks/use-permission-text/use-permission-text.js'
import { SHIPPED_PERMISSION_KEYS } from '@/support/shipped-permissions/shipped-permissions.constants.js'
import { messages } from '@/support/test/messages.js'

const shipped: Record<
  string,
  Record<
    string,
    Record<
      string,
      {
        description: string
        title: string
      }
    >
  >
> = messages.iam.shippedPermissions

const stored = {
  description: 'Stored once, in English.',
  group: 'profile',
  title: 'Stored title',
}

describe('usePermissionText', () => {
  it('says every shipped permission in the reader’s language, whatever the API sent', () => {
    const { result } = renderHookWithProviders(() => usePermissionText())

    for (const key of SHIPPED_PERMISSION_KEYS) {
      const [audience = '', grant = ''] = key.split(':')
      const [resource = '', action = ''] = grant.split('.')
      const words = shipped[audience]?.[resource]?.[action]
      const permission = {
        ...stored,
        key,
      }

      expect(result.current.titleOf(permission)).toBe(words?.title)
      expect(result.current.descriptionOf(permission)).toBe(words?.description)
    }
  })

  it('shows a key the catalogue does not word yet as the API sent it', () => {
    const { result } = renderHookWithProviders(() => usePermissionText())
    const permission = {
      description: 'Read your own profile.',
      key: 'checkout:profile.read',
      title: 'View profile',
    }

    expect(result.current.titleOf(permission)).toBe('View profile')
    expect(result.current.descriptionOf(permission)).toBe(
      'Read your own profile.',
    )
  })

  it('names a known group in the reader’s language, and an unknown one by its value', () => {
    const { result } = renderHookWithProviders(() => usePermissionText())

    expect(result.current.groupNameOf('role')).toBe(
      messages.iam.permissions.groups.role,
    )
    expect(result.current.groupNameOf('billing')).toBe('billing')
  })

  it('groups the permissions in the order the catalogue first lists each group', () => {
    const { result } = renderHookWithProviders(() => usePermissionText())
    const groups = result.current.groupsOf([
      {
        ...stored,
        group: 'role',
        key: '__ROLE_APP__:role.read',
      },
      {
        ...stored,
        group: 'member',
        key: '__ROLE_APP__:member.read',
      },
      {
        ...stored,
        group: 'role',
        key: '__ROLE_APP__:role.create',
      },
    ])

    expect(
      groups.map((group) => [
        group.group,
        result.current.groupNameOf(group.group),
        group.permissions.map((permission) => permission.key),
      ]),
    ).toEqual([
      [
        'role',
        messages.iam.permissions.groups.role,
        [
          '__ROLE_APP__:role.read',
          '__ROLE_APP__:role.create',
        ],
      ],
      [
        'member',
        messages.iam.permissions.groups.member,
        [
          '__ROLE_APP__:member.read',
        ],
      ],
    ])
  })
})
