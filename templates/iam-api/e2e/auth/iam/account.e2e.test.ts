// turystack:file-if sign_up_form
// turystack:if sign_in_password && sign_up_email_code || sign_in_password && sign_up_phone_code
import { assert, describe, expect, it } from 'vitest'
// turystack:else
import { describe, expect, it } from 'vitest'
// turystack:end

// turystack:if email_required || sign_up_email_code || sign_up_phone_code
import { testRun } from '@turystack/nestjs-testing/e2e'
// turystack:end

import {
  authorize,
// turystack:if sign_up_email_code || sign_up_phone_code
  codeSentTo,
// turystack:end
// turystack:if sign_up_email_code || sign_up_phone_code
  operator,
// turystack:end
// turystack:if sign_in_password
  PASSWORD,
// turystack:end
  requestAs,
// turystack:if sign_up_email_code || sign_up_phone_code
  signIn,
// turystack:end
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
// turystack:if sign_up_email_code || sign_up_phone_code

  it('gives who already has an account an organization of its own, once, and changes nothing of the account', async () => {
    const person = await operator()
    const flow = await authorize()
    const request = {
// turystack:if email_required
      email: person.email,
// turystack:end
// turystack:if sign_up_email_code
      email_code: await codeSentTo(person.email, 'sign_up', flow.transactionId),
// turystack:end
      name: 'Another Name',
      organization_name: 'Outra Viagens',
// turystack:if sign_in_password
      password: `another-${PASSWORD}`,
// turystack:end
// turystack:if phone_required
      phone: person.phone,
// turystack:end
// turystack:if sign_up_phone_code
      phone_code: await codeSentTo(person.phone, 'sign_up', flow.transactionId),
// turystack:end
      transaction_id: flow.transactionId,
    }
    const answers = await Promise.all([
      requestAs(undefined, 'auth', 'POST', 'sign-up').send(request),
      requestAs(undefined, 'auth', 'POST', 'sign-up').send(request),
    ])
    const signedUp = answers.find(({ status }) => status === 201)

    expect(answers.map(({ status }) => status).sort()).toEqual([
      201,
      400,
    ])
    // Answered as a new account is: nothing in it says that one existed.
    expect(Object.keys(signedUp?.body)).toEqual([
      'next_action',
    ])

    const accessToken = await flow.exchange(signedUp?.body.next_action.url)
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
        name: 'Outra Viagens',
      },
      role: {
        key: 'owner',
      },
      user: {
// turystack:if email_required
        email: person.email,
// turystack:end
        name: 'Platform Operator',
        user_id: person.user_id,
      },
    })
    // The run holds the one just founded; the platform's is no row of it.
    await expect(
      testRun().findRows('iam_membership', {
        user_id: person.user_id,
      }),
    ).resolves.toHaveLength(1)
// turystack:if sign_in_password

    assert(person.password, 'the operator came without a password')

    const account = {
      ...person,
      password: person.password,
    }
// turystack:else

    const account = person
// turystack:end

    expect((await signIn(account, 'console')).user_id).toBe(person.user_id)
    expect((await signIn(account, 'backoffice')).user_id).toBe(person.user_id)
  })

  it('tells nobody an account exists before the code is proved', async () => {
    const person = await operator()
    const answersTo = async (contacts: {
// turystack:if email_required
      email: string
// turystack:end
// turystack:if phone_required
      phone: string
// turystack:end
    }) => {
      const flow = await authorize()
      const { body, status } = await requestAs(
        undefined,
        'auth',
        'POST',
        'sign-up',
      ).send({
// turystack:if email_required
        email: contacts.email,
// turystack:end
// turystack:if sign_up_email_code
        email_code: '000000',
// turystack:end
        name: 'Ana Ribeiro',
        organization_name: 'Acme Viagens',
// turystack:if sign_in_password
        password: PASSWORD,
// turystack:end
// turystack:if phone_required
        phone: contacts.phone,
// turystack:end
// turystack:if sign_up_phone_code
        phone_code: '000000',
// turystack:end
        transaction_id: flow.transactionId,
      })

      return `${status} ${body.code}`
    }
    const known = await answersTo(person)
    const unknown = await answersTo({
// turystack:if email_required
      email: uniqueEmail(),
// turystack:end
// turystack:if phone_required
      phone: uniquePhone(),
// turystack:end
    })

    expect(known).toBe('400 iam.verification_failed')
    expect(unknown).toBe(known)
  })
// turystack:if email_required && phone_required

  it('takes nobody’s account by a contact typed beside another person’s', async () => {
    const person = await operator()
    const another = await operator()
    const flow = await authorize()
    const refused = await requestAs(undefined, 'auth', 'POST', 'sign-up')
      .send({
        email: person.email,
// turystack:if sign_up_email_code
        email_code: await codeSentTo(person.email, 'sign_up', flow.transactionId),
// turystack:end
        name: 'Ana Ribeiro',
        organization_name: 'Acme Viagens',
// turystack:if sign_in_password
        password: PASSWORD,
// turystack:end
        phone: another.phone,
// turystack:if sign_up_phone_code
        phone_code: await codeSentTo(another.phone, 'sign_up', flow.transactionId),
// turystack:end
        transaction_id: flow.transactionId,
      })
      .expect(409)

    expect(refused.body.code).toMatch(/^iam\.(?:already_registered|phone_taken)$/u)
    await expect(
      testRun().findRows('iam_membership', {
        user_id: person.user_id,
      }),
    ).resolves.toEqual([])
  })
// turystack:end
// turystack:end
})
