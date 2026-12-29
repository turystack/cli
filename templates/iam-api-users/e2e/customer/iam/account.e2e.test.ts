import { describe, expect, it } from 'vitest'

import {
  requestAs,
  signUp,
// turystack:if sign_in_password
  startAppSignIn,
// turystack:end
} from '../../support/harness.js'

describe('customer account (e2e)', () => {
  it('deletes the own account, ends its sessions, and signs it in no more @customer.getProfileImpact:default @customer.deleteAccount:default', async () => {
    const account = await signUp()
    const refresh = () =>
      requestAs(undefined, 'auth', 'POST', 'session:refresh').send({
        client_id: 'customer',
        refresh_token: account.refresh_token,
      })
    const impact = await requestAs(
      account,
      'customer',
      'GET',
      'profile/impact',
    )
      .query({
        action: 'delete_account',
      })
      .expect(200)

    expect(impact.body).toMatchObject({
      action: 'delete_account',
      blocking: [],
      impacted: expect.arrayContaining([
        expect.objectContaining({
          count: 1,
          kind: 'session',
        }),
      ]),
      reversible: false,
    })

    const deleted = await requestAs(
      account,
      'customer',
      'POST',
      'profile:delete-account',
    ).expect(200)

    expect(deleted.body.user_id).toBe(account.user_id)
// turystack:if sign_in_password
    expect(deleted.body).not.toHaveProperty('password_hash')
// turystack:end
    await requestAs(account, 'customer', 'GET', 'profile').expect(401)
    await refresh().expect(401)
// turystack:if sign_in_password
    await requestAs(undefined, 'auth', 'POST', 'sign-in')
      .send({
        __IDENTIFIER__: account.__SIGN_IN_CONTACT__,
        password: account.password,
        transaction_id: await startAppSignIn(),
      })
      .expect(401)
// turystack:end
  })
})
