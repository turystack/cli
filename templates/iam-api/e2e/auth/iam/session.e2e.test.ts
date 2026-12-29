import { describe, expect, it } from 'vitest'

import {
  authorize,
// turystack:if sign_in_code || code_request && !account_code
  codeSentTo,
// turystack:end
// turystack:if sign_in_password
  cookiesOf,
// turystack:end
  requestAs,
  signUp,
// turystack:if code_request && !account_code
  uniquePhone,
// turystack:end
} from '../../support/harness.js'

describe('session (e2e)', () => {
// turystack:if sign_in_password
  it('signs a person in with their password, answering where to go and never a session @auth.signIn:default', async () => {
    const account = await signUp()
    const flow = await authorize()
    const signedIn = await requestAs(undefined, 'auth', 'POST', 'sign-in')
      .send({
        __IDENTIFIER__: account.__SIGN_IN_CONTACT__,
        password: account.password,
        transaction_id: flow.transactionId,
      })
      .expect(200)

    expect(signedIn.body).toEqual({
      next_action: {
        type: 'redirect',
        url: expect.any(String),
      },
    })
    expect(cookiesOf(signedIn)).toEqual({})

    const accessToken = await flow.exchange(signedIn.body.next_action.url)
    const profile = await requestAs(
      {
        access_token: accessToken,
      },
      'console',
      'GET',
      'profile',
    ).expect(200)

    expect(profile.body.user.user_id).toBe(account.user_id)
  })

// turystack:end
// turystack:if sign_in_code
  it('signs a person in with the code sent to their contact @auth.sendCode:default @auth.signInWithCode:default', async () => {
    const account = await signUp()
    const code = await codeSentTo(account.__SIGN_IN_CONTACT__, 'sign_in')
    const flow = await authorize()
    const signedIn = await requestAs(
      undefined,
      'auth',
      'POST',
      'sign-in-with-code',
    )
      .send({
        code,
        __IDENTIFIER__: account.__SIGN_IN_CONTACT__,
        transaction_id: flow.transactionId,
      })
      .expect(200)
    const accessToken = await flow.exchange(signedIn.body.next_action.url)
    const profile = await requestAs(
      {
        access_token: accessToken,
      },
      'console',
      'GET',
      'profile',
    ).expect(200)

    expect(profile.body.user.user_id).toBe(account.user_id)
  })

// turystack:end
// turystack:if sign_in_social
  it('takes no identity a provider did not sign', async () => {
    const { transactionId } = await authorize()
    const refused = await requestAs(undefined, 'auth', 'POST', 'social')
      .send({
        id_token: 'not-a-token',
        provider: '__SOCIAL_PROVIDER__',
        transaction_id: transactionId,
      })
      .expect(401)

    expect(refused.body.code).toBe('social_auth.unauthorized')
  })

// turystack:end
// turystack:if code_request && !account_code
  it('sends the code that proves a new contact @auth.sendCode:default', async () => {
    const phone = uniquePhone()

    expect(await codeSentTo(phone, 'sign_up')).toMatch(/^\d{6}$/u)
  })

// turystack:end
  it('starts and renews no native sign-in for a site', async () => {
    const account = await signUp()
    const started = await requestAs(undefined, 'auth', 'POST', 'transactions')
      .send({
        client_id: 'console',
      })
      .expect(400)
    const renewed = await requestAs(
      undefined,
      'auth',
      'POST',
      'session:refresh',
    )
      .send({
        client_id: 'console',
        refresh_token: account.refresh_token,
      })

    expect(started.body.code).toBe('oauth.invalid_request')
    expect(renewed.body.code).toBe('oauth.invalid_grant')
  })
})
