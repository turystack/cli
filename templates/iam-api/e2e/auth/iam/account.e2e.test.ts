// turystack:file-if sign_up_form
import { describe, expect, it } from 'vitest'

// turystack:if email_required
import { testRun } from '@turystack/nestjs-testing/e2e'
// turystack:end

import {
  authorize,
// turystack:if sign_up_email_code || sign_up_phone_code
  codeSentTo,
// turystack:end
// turystack:if sign_in_password
  PASSWORD,
// turystack:end
  requestAs,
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
    const flow = await authorize()
    const signedUp = await requestAs(undefined, 'auth', 'POST', 'sign-up')
      .set('Accept-Language', '__SIGN_UP_LANGUAGES__')
      .send({
// turystack:if email_required
        email,
// turystack:end
// turystack:if sign_up_email_code
        email_code: await codeSentTo(email, 'sign_up', flow.transactionId),
// turystack:end
        name: 'Ana Ribeiro',
        organization_name: 'Acme Viagens',
// turystack:if sign_in_password
        password: PASSWORD,
// turystack:end
// turystack:if phone_required
        phone,
// turystack:end
// turystack:if sign_up_phone_code
        phone_code: await codeSentTo(phone, 'sign_up', flow.transactionId),
// turystack:end
        // A zone the server cannot read refuses nobody: the account opens in the product's own.
        time_zone: 'Mars/Olympus_Mons',
        transaction_id: flow.transactionId,
      })
      .expect(201)
    const accessToken = await flow.exchange(signedUp.body.next_action.url)
    const { body: profile } = await requestAs(
      {
        access_token: accessToken,
      },
      'console',
      'GET',
      'profile',
    ).expect(200)

    expect(profile).toMatchObject({
      organization: {
        name: 'Acme Viagens',
      },
      role: {
        key: 'owner',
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
    await expect(
      testRun().readRow(
        'iam_organization',
        profile.organization.organization_id,
      ),
    ).resolves.toMatchObject({
      is_test: true,
    })
// turystack:end
  })
})
