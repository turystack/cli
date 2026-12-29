// turystack:file-if sign_in_password
import { describe, expect, it } from 'vitest'

import {
// turystack:if notice_email && email_required
  noticeTo,
// turystack:end
  operator,
  requestAs,
  signIn,
} from '../../support/harness.js'

const NEW_PASSWORD = 'An0ther-Secret-Passw0rd!'

describe('backoffice password (e2e)', () => {
  it('changes the password, which then signs in, and keeps this session @backoffice.changePassword:default', async () => {
    const account = await operator()

    await requestAs(account, 'backoffice', 'POST', 'profile:change-password')
      .send({
        current_password: account.password,
        password: NEW_PASSWORD,
      })
      .expect(204)

    const signedIn = await signIn(
      {
        __SIGN_IN_CONTACT__: account.__SIGN_IN_CONTACT__,
        password: NEW_PASSWORD,
      },
      'backoffice',
    )

    expect(signedIn.user_id).toBe(account.user_id)
    await requestAs(account, 'backoffice', 'GET', 'profile').expect(200)
  })
// turystack:if notice_email && email_required

  it('tells the person by e-mail that their password changed', async () => {
    const account = await operator()

    await requestAs(account, 'backoffice', 'POST', 'profile:change-password')
      .send({
        current_password: account.password,
        password: NEW_PASSWORD,
      })
      .expect(204)

    await expect(
      noticeTo(account.email, 'passwordChanged'),
    ).resolves.toBeDefined()
  })
// turystack:end
})
