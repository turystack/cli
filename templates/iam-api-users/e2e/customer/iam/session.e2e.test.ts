import { describe, expect, it } from 'vitest'

import {
  requestAs,
  signIn,
  signUp,
} from '../../support/harness.js'

describe('customer session (e2e)', () => {
  it('signs the app in on its own screens, renews its session, and refuses it after the sign-out @auth.createTransaction:default @auth.refreshSession:default @customer.signOut:default', async () => {
    const account = await signUp()
    const renew = (refreshToken: string) =>
      requestAs(undefined, 'auth', 'POST', 'session:refresh').send({
        client_id: 'customer',
        refresh_token: refreshToken,
      })
    const renewed = await renew(account.refresh_token).expect(200)

    await requestAs(
      renewed.body,
      'customer',
      'POST',
      'session:sign-out',
    ).expect(204)

    const refused = await renew(renewed.body.refresh_token).expect(401)

    expect(refused.body.code).toBe('oauth.invalid_grant')
  })

  it('lists where the person is signed in, and signs the others out at once @customer.listSessions:default @customer.revokeSession:default @customer.revokeOtherSessions:default', async () => {
    const first = await signUp()
// turystack:if sign_in_password
    const second = await signIn({
      __SIGN_IN_CONTACT__: first.__SIGN_IN_CONTACT__,
      password: String(first.password),
    })
// turystack:else
    const second = await signIn(first)
// turystack:end
// turystack:if sign_in_password
    const third = await signIn({
      __SIGN_IN_CONTACT__: first.__SIGN_IN_CONTACT__,
      password: String(first.password),
    })
// turystack:else
    const third = await signIn(first)
// turystack:end
    const listed = await requestAs(
      third,
      'customer',
      'GET',
      'sessions',
    ).expect(200)
    const sessions = listed.body.data as {
      current: boolean
      session_id: string
    }[]

    expect(listed.body.meta.total_items).toBe(3)
    expect(sessions[0]).toMatchObject({
      client: 'customer',
      current: true,
// turystack:if sign_in_password
      device: 'Chrome on macOS',
// turystack:end
    })
    expect(sessions[0]).not.toHaveProperty('refresh_token_hash')

    await requestAs(
      third,
      'customer',
      'DELETE',
      `sessions/${sessions[1]?.session_id}`,
    ).expect(204)
    await requestAs(second, 'customer', 'GET', 'profile').expect(401)

    const revoked = await requestAs(
      third,
      'customer',
      'POST',
      'sessions:revoke-others',
    ).expect(200)

    expect(revoked.body).toEqual({
      revoked: 1,
    })
    await requestAs(first, 'customer', 'GET', 'profile').expect(401)
    await requestAs(third, 'customer', 'GET', 'profile').expect(200)
  })
})
