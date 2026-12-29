// turystack:file-if sign_up_form
import { describe, expect, it } from 'vitest'

// turystack:if email_required
import { testRun } from '@turystack/nestjs-testing/e2e'
// turystack:end

import {
// turystack:if sign_up_email_code || sign_up_phone_code
  codeSentTo,
// turystack:end
// turystack:if sign_in_password
  PASSWORD,
// turystack:end
  requestAs,
  startAppSignIn,
// turystack:if email_required
  uniqueEmail,
// turystack:end
// turystack:if phone_required
  uniquePhone,
// turystack:end
} from '../../support/harness.js'

describe('account (e2e)', () => {
  it('signs a person up already signed in, in the locale of the browser @auth.signUp:default', async () => {
// turystack:if email_required
    const email = uniqueEmail()
// turystack:end
// turystack:if phone_required
    const phone = uniquePhone()
// turystack:end
    const transactionId = await startAppSignIn()
    const signedUp = await requestAs(undefined, 'auth', 'POST', 'sign-up')
      .set('Accept-Language', '__SIGN_UP_LANGUAGES__')
      .send({
// turystack:if email_required
        email,
// turystack:end
// turystack:if sign_up_email_code
        email_code: await codeSentTo(email, 'sign_up', transactionId),
// turystack:end
        name: 'Ana Ribeiro',
// turystack:if sign_in_password
        password: PASSWORD,
// turystack:end
// turystack:if phone_required
        phone,
// turystack:end
// turystack:if sign_up_phone_code
        phone_code: await codeSentTo(phone, 'sign_up', transactionId),
// turystack:end
        // A zone the server cannot read refuses nobody: the account opens in the product's own.
        time_zone: 'Mars/Olympus_Mons',
        transaction_id: transactionId,
      })
      .expect(201)
    const { body: profile } = await requestAs(
      signedUp.body.next_action,
      'customer',
      'GET',
      'profile',
    ).expect(200)

    expect(profile).toMatchObject({
      role: {
        key: 'customer',
      },
      user: {
// turystack:if email_required
        email,
// turystack:end
// turystack:if sign_up_email_code
        email_verified: true,
// turystack:end
        locale: '__SIGN_UP_LOCALE__',
// turystack:if phone_required
        phone,
// turystack:end
// turystack:if sign_up_phone_code
        phone_verified: true,
// turystack:end
        time_zone: '__TIME_ZONE__',
      },
    })
// turystack:if email_required
    await expect(
      testRun().readRow('iam_user', profile.user.user_id),
    ).resolves.toMatchObject({
      is_test: true,
    })
// turystack:end
  })
})
