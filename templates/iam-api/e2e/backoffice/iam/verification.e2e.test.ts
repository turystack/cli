// turystack:file-if email_proof || phone_proof
import { describe, expect, it } from 'vitest'

import {
  deliveredTo,
  operator,
  requestAs,
// turystack:if email_proof
  uniqueEmail,
// turystack:end
// turystack:if phone_proof
  uniquePhone,
// turystack:end
} from '../../support/harness.js'

describe('backoffice verification (e2e)', () => {
// turystack:if email_verification
  it('verifies the e-mail with the code sent to it @backoffice.sendVerificationCode:default @backoffice.verifyContact:default', async () => {
    const account = await operator()
    const sent = await requestAs(
      account,
      'backoffice',
      'POST',
      'profile:send-verification-code',
    )
      .send({
        channel: 'email',
      })
      .expect(200)

    expect(sent.body).toEqual({
      channel: 'email',
      destination: expect.stringMatching(/^.•••@/u),
      expires_at: expect.any(String),
      resend_available_at: expect.any(String),
    })

    const verified = await requestAs(
      account,
      'backoffice',
      'POST',
      'profile:verify-contact',
    )
      .send({
        channel: 'email',
        code: (await deliveredTo(account.email, 'code')).code,
      })
      .expect(200)

    expect(verified.body.user.email_verified).toBe(true)
  })

// turystack:end
// turystack:if email_proof
  it('moves the account to the address that proved its code, and tells it @backoffice.requestEmailChange:default @backoffice.confirmEmailChange:default', async () => {
    const account = await operator()
    const email = uniqueEmail()

    await requestAs(
      account,
      'backoffice',
      'POST',
      'profile:request-email-change',
    )
      .send({
        email,
      })
      .expect(200)

    const changed = await requestAs(
      account,
      'backoffice',
      'POST',
      'profile:confirm-email-change',
    )
      .send({
        code: (await deliveredTo(email, 'code')).code,
        email,
      })
      .expect(200)

    expect(changed.body.user).toMatchObject({
      email,
      email_verified: true,
    })
    expect((await deliveredTo(email, 'email_changed')).email).toBe(email)
  })
// turystack:end
// turystack:if phone_proof
// turystack:if email_proof

// turystack:end
  it('moves the account to the number that proved its code @backoffice.requestPhoneChange:default @backoffice.confirmPhoneChange:default', async () => {
    const account = await operator()
    const phone = uniquePhone()

    await requestAs(
      account,
      'backoffice',
      'POST',
      'profile:request-phone-change',
    )
      .send({
        phone,
      })
      .expect(200)

    const phoneChanged = await requestAs(
      account,
      'backoffice',
      'POST',
      'profile:confirm-phone-change',
    )
      .send({
        code: (await deliveredTo(phone, 'code')).code,
        phone,
      })
      .expect(200)

    expect(phoneChanged.body.user).toMatchObject({
      phone,
      phone_verified: true,
    })
  })
// turystack:end
})
