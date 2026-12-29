// turystack:file-if sign_in_password
import { describe, expect, it } from 'vitest'

import {
// turystack:if notice_email && email_required
  noticeTo,
// turystack:end
  requestAs,
  signIn,
  signUp,
} from '../../support/harness.js'

const NEW_PASSWORD = 'An0ther-Secret-Passw0rd!'

describe('customer password (e2e)', () => {
  it('changes the password, which then signs in, and keeps this session @customer.changePassword:default', async () => {
    const account = await signUp()

    await requestAs(account, 'customer', 'POST', 'profile:change-password')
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
      'customer',
    )

    expect(signedIn.user_id).toBe(account.user_id)
    await requestAs(account, 'customer', 'GET', 'profile').expect(200)
  })
// turystack:if notice_email && email_required

  it('tells the person by e-mail that their password changed', async () => {
    const account = await signUp()

    await requestAs(account, 'customer', 'POST', 'profile:change-password')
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
