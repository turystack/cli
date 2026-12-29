import { describe, expect, it } from 'vitest'

import {
  mockPermission,
  PERMISSION_KEYS,
  Permission,
} from '@/entities/permission/index.js'

describe('Permission', () => {
  it('is for the audience that owns its key, and no other', () => {
    const permission = mockPermission()

    expect(permission.isFor('backoffice')).toBe(true)
    expect(permission.isFor('customer')).toBe(false)
  })

  it('counts every key the catalogue ships as a key', () => {
    for (const key of PERMISSION_KEYS) {
      expect(Permission.isKey(key)).toBe(true)
    }
  })

  it('does not count a key the catalogue no longer ships', () => {
    expect(Permission.isKey('backoffice:removed.long-ago')).toBe(false)
  })
})
