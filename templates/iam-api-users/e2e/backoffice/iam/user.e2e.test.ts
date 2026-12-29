import { describe, expect, it } from 'vitest'

// turystack:if customer_by_team
import {
// turystack:if sign_in_email_code && email_required || sign_in_phone_code && phone_required || recovery_email && email_required || recovery_phone && phone_required
  codeSentTo,
// turystack:end
  deliveredTo,
  operator,
  requestAs,
  signUp,
// turystack:if sign_in_email_code && email_required || sign_in_phone_code && phone_required || recovery_email && email_required || recovery_phone && phone_required
  startAppSignIn,
// turystack:end
// turystack:if email_required
  uniqueEmail,
// turystack:end
// turystack:if phone_required
  uniquePhone,
// turystack:end
} from '../../support/harness.js'
// turystack:else
import { operator, requestAs, signUp } from '../../support/harness.js'
// turystack:end

describe('backoffice users (e2e)', () => {
  it('finds a person by their contact, with their roles and never with a hash @backoffice.listUsers:default @backoffice.getUser:default', async () => {
    const staff = await operator()
    const person = await signUp()
    const listed = await requestAs(staff, 'backoffice', 'GET', 'users')
      .query({
        search: `=${person.__PRIMARY_CONTACT__}`,
      })
      .expect(200)
    const read = await requestAs(
      staff,
      'backoffice',
      'GET',
      `users/${person.user_id}`,
    ).expect(200)

    expect(listed.body.data).toEqual([
      expect.objectContaining({
        __PRIMARY_CONTACT__: person.__PRIMARY_CONTACT__,
        roles: [
          expect.objectContaining({
            audience: 'customer',
            key: 'customer',
          }),
        ],
        user_id: person.user_id,
      }),
    ])
// turystack:if sign_in_password
    expect(listed.body.data[0]).not.toHaveProperty('password_hash')
// turystack:end
    expect(read.body.__PRIMARY_CONTACT__).toBe(person.__PRIMARY_CONTACT__)
  })
// turystack:if customer_by_team

  it('registers a customer who claims the account by proving the contact @backoffice.createUser:default', async () => {
    const staff = await operator()
// turystack:if email_required
    const email = uniqueEmail()
// turystack:end
// turystack:if phone_required
    const phone = uniquePhone()
// turystack:end
    const body = {
// turystack:if email_required
      email,
// turystack:end
      name: 'Bia Souza',
// turystack:if phone_required
      phone,
// turystack:end
    }
    const register = () =>
      requestAs(staff, 'backoffice', 'POST', 'users').send(body)
    const registered = await register().expect(201)

    expect(registered.body).toMatchObject({
      ...body,
// turystack:if email
      email_verified: false,
// turystack:end
      last_signed_in_at: null,
// turystack:if phone
      phone_verified: false,
// turystack:end
    })
// turystack:if customer_notice_email
    expect((await deliveredTo(email, 'customer_account')).to).toBe(email)
// turystack:else
    // WhatsApp names who receives it by the digits alone.
    expect((await deliveredTo(phone, 'customer_account')).to).toBe(
      phone.slice(1),
    )
// turystack:end

    const refused = await register().expect(409)

// turystack:if email_required
    expect(refused.body.code).toBe('iam.email_taken')
// turystack:else
    expect(refused.body.code).toBe('iam.phone_taken')
// turystack:end
// turystack:if sign_in_email_code && email_required || sign_in_phone_code && phone_required || recovery_email && email_required || recovery_phone && phone_required

    const transactionId = await startAppSignIn()
// turystack:if sign_in_email_code && email_required
    const claimed = await requestAs(undefined, 'auth', 'POST', 'sign-in-with-code')
      .send({
        code: await codeSentTo(email, 'sign_in'),
// turystack:if phone_proof
        identifier: email,
// turystack:else
        email,
// turystack:end
        transaction_id: transactionId,
      })
      .expect(200)
// turystack:else
// turystack:if sign_in_phone_code && phone_required
    const claimed = await requestAs(undefined, 'auth', 'POST', 'sign-in-with-code')
      .send({
        code: await codeSentTo(phone, 'sign_in'),
        identifier: phone,
        transaction_id: transactionId,
      })
      .expect(200)
// turystack:else
// turystack:if recovery_email && email_required
    const claimed = await requestAs(undefined, 'auth', 'POST', 'password-reset')
      .send({
        code: await codeSentTo(email, 'password_reset'),
// turystack:if phone_proof
        identifier: email,
// turystack:else
        email,
// turystack:end
        password: 'An0ther-Secret-Passw0rd!',
        transaction_id: transactionId,
      })
      .expect(200)
// turystack:else
    const claimed = await requestAs(undefined, 'auth', 'POST', 'password-reset')
      .send({
        code: await codeSentTo(phone, 'password_reset'),
        identifier: phone,
        password: 'An0ther-Secret-Passw0rd!',
        transaction_id: transactionId,
      })
      .expect(200)
// turystack:end
// turystack:end
// turystack:end
    const profile = await requestAs(
      claimed.body.next_action,
      'customer',
      'GET',
      'profile',
    ).expect(200)

    expect(profile.body.user).toMatchObject({
// turystack:if sign_in_email_code && email_required
      email_verified: true,
// turystack:else
// turystack:if sign_in_phone_code && phone_required
      phone_verified: true,
// turystack:else
// turystack:if recovery_email && email_required
      email_verified: true,
// turystack:else
      phone_verified: true,
// turystack:end
// turystack:end
// turystack:end
      user_id: registered.body.user_id,
    })
// turystack:end
  })
// turystack:end
})
