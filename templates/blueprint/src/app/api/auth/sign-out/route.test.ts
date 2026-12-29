import { describe, expect, it } from 'vitest'

import { POST } from './route'
import { SESSION_COOKIE_NAME } from '@/lib/session'

describe('sign-out', () => {
  it('sends the person to the sign-in of the address they are on, without the session', () => {
    const response = POST()

    expect(response.status).toBe(303)
    expect(response.headers.get('location')).toBe('/sign-in')
    expect(response.headers.get('set-cookie')).toMatch(
      new RegExp(`^${SESSION_COOKIE_NAME}=;.*Expires=Thu, 01 Jan 1970`),
    )
  })
})
