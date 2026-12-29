import { describe, expect, it } from 'vitest'

import {
// turystack:if sign_in_password
  authorize,
// turystack:end
  operator,
  requestAs,
} from '../../support/harness.js'

describe('backoffice account (e2e)', () => {
  it('deletes the own account, ends its sessions, and signs it in no more @backoffice.getProfileImpact:default @backoffice.deleteAccount:default', async () => {
    // A team never loses its last operator: this one leaves another behind.
    const colleague = await operator()
    const account = await operator()
    const refresh = () =>
      requestAs(undefined, 'auth', 'POST', 'refresh?client_id=backoffice').set(
        'Cookie',
        `refresh_backoffice=${account.refresh_token}`,
      )
    const impact = await requestAs(
      account,
      'backoffice',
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
      'backoffice',
      'POST',
      'profile:delete-account',
    ).expect(200)

    expect(deleted.body.user_id).toBe(account.user_id)
// turystack:if sign_in_password
    expect(deleted.body).not.toHaveProperty('password_hash')
// turystack:end
    await requestAs(account, 'backoffice', 'GET', 'profile').expect(401)
    await refresh().expect(401)
// turystack:if sign_in_password
    await requestAs(undefined, 'auth', 'POST', 'sign-in')
      .send({
        __IDENTIFIER__: account.__SIGN_IN_CONTACT__,
        password: account.password,
        transaction_id: (await authorize('backoffice')).transactionId,
      })
      .expect(401)
// turystack:end
    await requestAs(colleague, 'backoffice', 'GET', 'profile').expect(200)
  })
})
