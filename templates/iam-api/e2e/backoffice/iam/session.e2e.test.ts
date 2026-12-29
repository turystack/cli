import { describe, expect, it } from 'vitest'

import {
  operator,
  requestAs,
  setCookies,
} from '../../support/harness.js'

describe('backoffice session (e2e)', () => {
  it('revokes the session and expires its cookies: it refreshes before and is refused after @backoffice.signOut:default', async () => {
    const account = await operator()
    const cookie = `refresh_backoffice=${account.refresh_token}`
    const refresh = () =>
      requestAs(
        undefined,
        'auth',
        'POST',
        'refresh?client_id=backoffice',
      ).set('Cookie', cookie)

    await refresh().expect(200)

    const signedOut = await requestAs(
      undefined,
      'backoffice',
      'POST',
      'session:sign-out',
    )
      .set('Cookie', cookie)
      .expect(204)

    expect(setCookies(signedOut)).toEqual([
      expect.stringMatching(/^session_backoffice=;.*Max-Age=0/u),
      expect.stringMatching(/^refresh_backoffice=;.*Max-Age=0/u),
    ])
    await refresh().expect(401)
  })

  it('lists where the person is signed in, and signs the others out at once @backoffice.listSessions:default @backoffice.revokeSession:default @backoffice.revokeOtherSessions:default', async () => {
    const first = await operator()
    const second = await operator(first.label)
    const third = await operator(first.label)
    const listed = await requestAs(
      third,
      'backoffice',
      'GET',
      'sessions',
    ).expect(200)
    const sessions = listed.body.data as {
      current: boolean
      session_id: string
    }[]

    expect(listed.body.meta.total_items).toBe(3)
    expect(sessions[0]).toMatchObject({
      client: 'backoffice',
      current: true,
      device: 'Chrome on macOS',
    })
    expect(sessions[0]).not.toHaveProperty('refresh_token_hash')

    await requestAs(
      third,
      'backoffice',
      'DELETE',
      `sessions/${sessions[1]?.session_id}`,
    ).expect(204)
    await requestAs(second, 'backoffice', 'GET', 'profile').expect(401)

    const revoked = await requestAs(
      third,
      'backoffice',
      'POST',
      'sessions:revoke-others',
    ).expect(200)

    expect(revoked.body).toEqual({
      revoked: 1,
    })
    await requestAs(first, 'backoffice', 'GET', 'profile').expect(401)
    await requestAs(third, 'backoffice', 'GET', 'profile').expect(200)
  })
})
