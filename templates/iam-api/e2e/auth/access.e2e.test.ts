import { describe, expect, it } from 'vitest'

import { wrongAccess } from '../support/access.js'

describe('who reaches the auth operations (e2e)', () => {
  it('opens every operation to who did not sign in', async () => {
    await expect(wrongAccess('auth')).resolves.toEqual([])
  })
})
