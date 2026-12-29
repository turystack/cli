// turystack:file-if company
import { assert, describe, expect, it } from 'vitest'

import {
  authorize,
// turystack:if !sign_in_password
  completeAuthorization,
// turystack:end
  joinAnother,
  organizationOf,
  requestAs,
  signUp,
} from '../../support/harness.js'

describe('organization choice (e2e)', () => {
  it('sends who belongs to two organizations to choose, and opens the session in the one chosen @auth.listOrganizations:default @auth.chooseOrganization:default', async () => {
    const person = await signUp()
    const other = await signUp()
    await joinAnother(other, person)

    const flow = await authorize()
// turystack:if sign_in_password
    const signedIn = await requestAs(undefined, 'auth', 'POST', 'sign-in')
      .send({
        __IDENTIFIER__: person.__SIGN_IN_CONTACT__,
        password: person.password,
        transaction_id: flow.transactionId,
      })
      .expect(200)
    const next = new URL(signedIn.body.next_action.url)
// turystack:else
    const signedIn = await completeAuthorization(person, flow.transactionId)
    const next = new URL(signedIn.redirectTo)
// turystack:end
    const transactionId = next.searchParams.get('transaction_id')

    assert(transactionId, 'the sign-in answered no transaction to choose on')
    expect(next.pathname).toBe('/organization')

    const listed = await requestAs(undefined, 'auth', 'GET', 'organizations')
      .query({
        transaction_id: transactionId,
      })
      .expect(200)
    const chosen = await organizationOf(other)

    expect(
      listed.body.data.map(
        (organization: { organization_id: string }) =>
          organization.organization_id,
      ),
    ).toEqual(
      expect.arrayContaining([
        await organizationOf(person),
        chosen,
      ]),
    )

    const completed = await requestAs(
      undefined,
      'auth',
      'POST',
      'organization',
    )
      .send({
        organization_id: chosen,
        transaction_id: transactionId,
      })
      .expect(200)
    const accessToken = await flow.exchange(completed.body.next_action.url)
    const profile = await requestAs(
      {
        access_token: accessToken,
      },
      'console',
      'GET',
      'profile',
    ).expect(200)

    expect(profile.body).toMatchObject({
      organization: {
        organization_id: chosen,
      },
      role: {
        key: 'member',
      },
    })
  })
})
