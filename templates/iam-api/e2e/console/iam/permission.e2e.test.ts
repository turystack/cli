import { describe, expect, it } from 'vitest'

import { requestAs, signUp } from '../../support/harness.js'

describe('console permissions (e2e)', () => {
  it('lists the keys a role may grant, the console’s alone @console.listPermissions:default', async () => {
    const listed = await requestAs(
      await signUp(),
      'console',
      'GET',
      'permissions',
    ).expect(200)
    const keys = listed.body.data.map(
      (permission: { key: string }) => permission.key,
    ) as string[]

    expect(keys.length).toBeGreaterThan(0)
    expect(listed.body.meta.total_items).toBe(keys.length)
    expect(keys.filter((key) => !key.startsWith('console:'))).toEqual([])
  })
})
