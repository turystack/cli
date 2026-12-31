import { describe, expect, it } from 'vitest'

import { operator, requestAs } from '../../support/harness.js'

describe('backoffice permissions (e2e)', () => {
  it('lists the keys of the team and of the customers, each with its audience @backoffice.listPermissions:default', async () => {
    const listed = await requestAs(
      await operator(),
      'backoffice',
      'GET',
      'permissions',
    ).expect(200)
    const audiences = new Set(
      listed.body.data.map(
        (permission: { audience: string }) => permission.audience,
      ),
    )

    expect(listed.body.meta.total_items).toBe(listed.body.data.length)
    expect(audiences).toContain('backoffice')
// turystack:if company
    expect(audiences).toContain('console')
// turystack:else
    expect(audiences).toContain('customer')
// turystack:end
  })
})
