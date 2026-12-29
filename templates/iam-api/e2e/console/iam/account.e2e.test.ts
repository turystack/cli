import { describe, expect, it } from 'vitest'

import {
// turystack:if sign_in_password
  authorize,
// turystack:end
  join,
  requestAs,
  signUp,
} from '../../support/harness.js'

describe('console account (e2e)', () => {
  it('deletes the own account, ends its sessions, and signs it in no more @console.getProfileImpact:default @console.deleteAccount:default', async () => {
    const owner = await signUp()
    const account = await join(owner)
    const refresh = () =>
      requestAs(undefined, 'auth', 'POST', 'refresh?client_id=console').set(
        'Cookie',
        `refresh_console=${account.refresh_token}`,
      )
    const impact = await requestAs(
      account,
      'console',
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
      'console',
      'POST',
      'profile:delete-account',
    ).expect(200)

    expect(deleted.body.user_id).toBe(account.user_id)
// turystack:if sign_in_password
    expect(deleted.body).not.toHaveProperty('password_hash')
// turystack:end
    await requestAs(account, 'console', 'GET', 'profile').expect(401)
    await refresh().expect(401)
// turystack:if sign_in_password
    await requestAs(undefined, 'auth', 'POST', 'sign-in')
      .send({
        __IDENTIFIER__: account.__SIGN_IN_CONTACT__,
        password: account.password,
        transaction_id: (await authorize('console')).transactionId,
      })
      .expect(401)
// turystack:end
    await requestAs(owner, 'console', 'GET', 'profile').expect(200)
  })

  it('refuses the last owner of an organization, who stays signed in', async () => {
    const owner = await signUp()
    const impact = await requestAs(owner, 'console', 'GET', 'profile/impact')
      .query({
        action: 'delete_account',
      })
      .expect(200)

    expect(impact.body.blocking).toEqual([
      {
        code: 'iam.last_owner',
        count: 1,
      },
    ])

    const refused = await requestAs(
      owner,
      'console',
      'POST',
      'profile:delete-account',
    ).expect(409)

    expect(refused.body.code).toBe('iam.last_owner')
    await requestAs(owner, 'console', 'GET', 'profile').expect(200)
  })
})
