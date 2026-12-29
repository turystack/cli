import { describe, expect, it } from 'vitest'

import {
// turystack:if sign_in_code || code_request && !account_code
  codeSentTo,
// turystack:end
// turystack:if sign_in_password
  cookiesOf,
// turystack:end
  operator,
  requestAs,
// turystack:if sign_in_code || sign_in_password
  signUp,
// turystack:end
  startAppSignIn,
// turystack:if code_request && !account_code
  uniquePhone,
// turystack:end
} from '../../support/harness.js'

describe('session (e2e)', () => {
// turystack:if sign_in_password
  it('signs a person in with their password, answering the app with its tokens and never a cookie @auth.signIn:default', async () => {
    const account = await signUp()
    const signedIn = await requestAs(undefined, 'auth', 'POST', 'sign-in')
      .send({
        __IDENTIFIER__: account.__SIGN_IN_CONTACT__,
        password: account.password,
        transaction_id: await startAppSignIn(),
      })
      .expect(200)

    expect(signedIn.body).toEqual({
      next_action: {
        access_token: expect.any(String),
        expires_at: expect.any(Number),
        refresh_token: expect.any(String),
        type: 'session',
      },
    })
    expect(cookiesOf(signedIn)).toEqual({})

    const profile = await requestAs(
      signedIn.body.next_action,
      'customer',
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
    const signedIn = await requestAs(
      undefined,
      'auth',
      'POST',
      'sign-in-with-code',
    )
      .send({
        code,
        __IDENTIFIER__: account.__SIGN_IN_CONTACT__,
        transaction_id: await startAppSignIn(),
      })
      .expect(200)
    const profile = await requestAs(
      signedIn.body.next_action,
      'customer',
      'GET',
      'profile',
    ).expect(200)

    expect(profile.body.user.user_id).toBe(account.user_id)
  })

// turystack:end
// turystack:if sign_in_social
  it('takes no identity a provider did not sign', async () => {
    const refused = await requestAs(undefined, 'auth', 'POST', 'social')
      .send({
        id_token: 'not-a-token',
        provider: '__SOCIAL_PROVIDER__',
        transaction_id: await startAppSignIn(),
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
    const staff = await operator()
    const started = await requestAs(undefined, 'auth', 'POST', 'transactions')
      .send({
        client_id: 'backoffice',
      })
      .expect(400)
    const renewed = await requestAs(
      undefined,
      'auth',
      'POST',
      'session:refresh',
    )
      .send({
        client_id: 'backoffice',
        refresh_token: staff.refresh_token,
      })

    expect(started.body.code).toBe('oauth.invalid_request')
    expect(renewed.body.code).toBe('oauth.invalid_grant')
  })
})
