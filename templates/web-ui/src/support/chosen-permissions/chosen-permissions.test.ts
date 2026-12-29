import { describe, expect, it } from 'vitest'

import type { BasePermission } from '@/register.js'
import {
  chosenKeysOf,
  chosenPermissionsOf,
} from '@/support/chosen-permissions/chosen-permissions.js'

const ENTRY = {
  description: 'x',
  title: 'x',
}

const CATALOGUE: BasePermission[] = [
  {
    ...ENTRY,
    group: 'profile',
    is_always_granted: true,
    key: '__ROLE_APP__:profile.read',
  },
  {
    ...ENTRY,
    group: 'role',
    is_always_granted: false,
    key: '__ROLE_APP__:role.read',
  },
  {
    ...ENTRY,
    group: 'role',
    key: '__ROLE_APP__:role.update',
  },
]

describe('the permissions a person chooses', () => {
  it('leave out what every role gives, and keep a key the API says nothing about', () => {
    expect(chosenPermissionsOf(CATALOGUE).map(({ key }) => key)).toEqual([
      '__ROLE_APP__:role.read',
      '__ROLE_APP__:role.update',
    ])
  })

  it('are what is left of a role, with a key the catalogue no longer lists', () => {
    expect(
      chosenKeysOf(
        [
          '__ROLE_APP__:profile.read',
          '__ROLE_APP__:role.read',
          '__ROLE_APP__:retired.key',
        ],
        CATALOGUE,
      ),
    ).toEqual([
      '__ROLE_APP__:role.read',
      '__ROLE_APP__:retired.key',
    ])
  })
})
