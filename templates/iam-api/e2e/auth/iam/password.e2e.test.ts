// turystack:file-if sign_in_password
import { describe, it } from 'vitest'
// turystack:if recovery_email && !recovery_phone && !email_required || recovery_phone && !recovery_email && !phone_required

import { testRun } from '@turystack/nestjs-testing/e2e'
// turystack:end

import {
  authorize,
  codeSentTo,
  requestAs,
  signIn,
  signUp,
// turystack:if recovery_email && !recovery_phone && !email_required
  uniqueEmail,
// turystack:end
// turystack:if recovery_phone && !recovery_email && !phone_required
  uniquePhone,
// turystack:end
} from '../../support/harness.js'

const NEW_PASSWORD = 'An0ther-Secret-Passw0rd!'

describe('password reset (e2e)', () => {
// turystack:if sign_in_code
  it('sets the new password with the code, ends every session, and signs in @auth.resetPassword:default',
// turystack:else
  it('sets the new password with the code, ends every session, and signs in @auth.sendCode:default @auth.resetPassword:default',
// turystack:end
 async () => {
    const account = await signUp()
// turystack:if recovery_email && email_required
    const contact = account.email
// turystack:else
// turystack:if recovery_phone && phone_required
    const contact = account.phone
// turystack:else
// turystack:if recovery_email
    const contact = uniqueEmail()

    // The contact that recovers the password is one the sign-up does not ask for.
    await testRun().changeRow('iam_user', account.user_id, {
      email: contact,
      email_verified_at: new Date().toISOString(),
    })

// turystack:else
    const contact = uniquePhone()

    // The contact that recovers the password is one the sign-up does not ask for.
    await testRun().changeRow('iam_user', account.user_id, {
      phone: contact,
      phone_verified_at: new Date().toISOString(),
    })

// turystack:end
// turystack:end
// turystack:end
    const code = await codeSentTo(contact, 'password_reset')
    const flow = await authorize()
    const reset = await requestAs(undefined, 'auth', 'POST', 'password-reset')
      .send({
        code,
        __IDENTIFIER__: contact,
        password: NEW_PASSWORD,
        transaction_id: flow.transactionId,
      })
      .expect(200)
    const accessToken = await flow.exchange(reset.body.next_action.url)

    await requestAs(account, 'console', 'GET', 'profile').expect(401)
    await requestAs(
      {
        access_token: accessToken,
      },
      'console',
      'GET',
      'profile',
    ).expect(200)
    await signIn({
      __SIGN_IN_CONTACT__: account.__SIGN_IN_CONTACT__,
      password: NEW_PASSWORD,
    })
  })
})
