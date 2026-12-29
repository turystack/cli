import { describe, expect, it } from 'vitest'

import {
  authorize,
// turystack:if account_form && sign_up_phone_code && invite_to_email || account_form && invitation_email_code && !invite_to_email
  codeSentTo,
// turystack:end
  invite,
// turystack:if invite_link || !invite_to_email
  inviteeOf,
// turystack:end
  operator,
// turystack:if sign_in_password
  PASSWORD,
// turystack:end
// turystack:if account_form && phone_required
  phoneOf,
// turystack:end
// turystack:if invite_link
  provedToken,
// turystack:end
  requestAs,
// turystack:if invite_link
  shippedRole,
// turystack:end
// turystack:if invite_link
  tokenOf,
// turystack:end
  uniqueEmail,
} from '../../support/harness.js'

// turystack:if account_form
describe('invitation (e2e)', () => {
  it('shows what the link offers, puts the person on the team, and spends the link @auth.getInvitation:default @auth.acceptInvitation:default', async () => {
    const email = uniqueEmail()
// turystack:if phone_required
    const phone = phoneOf(email)
// turystack:end
    const { token } = await invite(await operator(), email)
    const read = () =>
      requestAs(undefined, 'auth', 'GET', 'invitations').set(
        'invitation-token',
        token,
      )
    const offer = await read().expect(200)

    expect(offer.body).toMatchObject({
// turystack:if invite_to_email
      email,
// turystack:else
      ...inviteeOf(email),
// turystack:end
      role: {
        key: 'operator',
      },
    })
    // Who holds the link learns nothing of whether the address has an account.
    expect(offer.body).not.toHaveProperty('account')

    const flow = await authorize('backoffice')
    const accepted = await requestAs(
      undefined,
      'auth',
      'POST',
      'invitation:accept',
    )
      .send({
// turystack:if invitation_email && !invite_to_email
        email,
// turystack:end
// turystack:if invitation_email_code && !invite_to_email
        email_code: await codeSentTo(email, 'sign_up', flow.transactionId),
// turystack:end
        name: 'Bia Souza',
// turystack:if sign_in_password
        password: PASSWORD,
// turystack:end
// turystack:if phone_required && invite_to_email
        phone,
// turystack:end
// turystack:if sign_up_phone_code && invite_to_email
        phone_code: await codeSentTo(phone, 'sign_up', flow.transactionId),
// turystack:end
        token,
        transaction_id: flow.transactionId,
      })
      .expect(200)
    const accessToken = await flow.exchange(accepted.body.next_action.url)
    const profile = await requestAs(
      {
        access_token: accessToken,
      },
      'backoffice',
      'GET',
      'profile',
    ).expect(200)

    expect(profile.body).toMatchObject({
      role: {
        key: 'operator',
      },
      user: {
// turystack:if email_required
        email,
        email_verified: true,
// turystack:end
// turystack:if phone_required
        phone,
// turystack:end
      },
    })
    await read().expect(401)
  })
})
// turystack:else
describe('invitation (e2e)', () => {
  it('shows what the link offers, and is spent by no identity a provider did not sign @auth.getInvitation:default', async () => {
    const staff = await operator()
    const email = uniqueEmail()
    const { token } = await invite(staff, email)
    const read = () =>
      requestAs(undefined, 'auth', 'GET', 'invitations').set(
        'invitation-token',
        token,
      )
    const { transactionId } = await authorize('backoffice')
    const refused = await requestAs(
      undefined,
      'auth',
      'POST',
      'invitation:accept',
    )
      .send({
        id_token: 'not-a-token',
        provider: '__SOCIAL_PROVIDER__',
        token,
        transaction_id: transactionId,
      })
      .expect(401)
    const offer = await read().expect(200)

    expect(refused.body.code).toBe('social_auth.unauthorized')
// turystack:if invite_to_email
    expect(offer.body.email).toBe(email)
// turystack:else
    expect(offer.body).toMatchObject(inviteeOf(email))
// turystack:end
  })
})
// turystack:end
// turystack:if invite_link

describe('invitation by a copied link (e2e)', () => {
  it('names nobody until the code of the contact invited proves who opened it @auth.sendInvitationCode:default @auth.verifyInvitation:default', async () => {
    const staff = await operator()
    const email = uniqueEmail()
    const created = await requestAs(
      staff,
      'backoffice',
      'POST',
      'invitations',
    )
      .send({
        ...inviteeOf(email),
        role_id: await shippedRole(staff, 'operator'),
      })
      .expect(201)
    const copied = tokenOf(created.body.link)
    const read = (token: string) =>
      requestAs(undefined, 'auth', 'GET', 'invitations')
        .set('invitation-token', token)
        .expect(200)
    const unproved = await read(copied)

    expect(unproved.body.destination).toEqual(expect.any(String))
    expect(unproved.body.__INVITED_CONTACT__).toBeNull()

    await requestAs(undefined, 'auth', 'POST', 'invitation:verify')
      .send({
        code: '000000',
        token: copied,
      })
      .expect(400)

    const proved = await read(await provedToken(email, copied))

    expect(proved.body.destination).toBeNull()
    expect(proved.body.__INVITED_CONTACT__).toBe(
      inviteeOf(email).__INVITED_CONTACT__,
    )
  })
})
// turystack:end
