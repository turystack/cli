// turystack:file-if sign_in_social
import { describe, expect, it } from 'vitest'

import { generateId } from '@turystack/fields/id'
import { testRun } from '@turystack/nestjs-testing/e2e'

import {
  operator,
  requestAs,
  type Session,
} from '../../support/harness.js'

describe('backoffice social identities (e2e)', () => {
  // No E2E holds a provider key: the run writes the link a provider sign-in would have made.
  async function linked(person: Session): Promise<string> {
    const [identity] = await testRun().seed<{
      user_social_identity_id: string
    }>('iam_user_social_identity', [
      {
        provider: '__SOCIAL_PROVIDER__',
        provider_email: null,
        provider_user_id: generateId('usi'),
        user_id: person.user_id,
      },
    ])

    return String(identity?.user_social_identity_id)
  }

  async function linkedTo(person: Session): Promise<string[]> {
    const profile = await requestAs(person, 'backoffice', 'GET', 'profile').expect(
      200,
    )

    return profile.body.user.social_identities.map(
      (identity: { user_social_identity_id: string }) =>
        identity.user_social_identity_id,
    )
  }

  it('unlinks a provider of the account, and answers the one of another person as not found @backoffice.deleteUserSocialIdentity:default', async () => {
    const account = await operator()
    const other = await operator()
    const kept = await linked(account)
    const unlinked = await linked(account)
    const theirs = await linked(other)

    expect(await linkedTo(account)).toEqual(
      expect.arrayContaining([
        kept,
        unlinked,
      ]),
    )

    const answered = await requestAs(
      account,
      'backoffice',
      'DELETE',
      `user-social-identities/${unlinked}`,
    ).expect(200)
    const left = answered.body.user.social_identities.map(
      (identity: { user_social_identity_id: string }) =>
        identity.user_social_identity_id,
    )

    expect(left).toContain(kept)
    expect(left).not.toContain(unlinked)
    expect(await linkedTo(account)).toEqual(left)

    const refused = await requestAs(
      account,
      'backoffice',
      'DELETE',
      `user-social-identities/${theirs}`,
    ).expect(404)

    expect(refused.body.code).toBe('iam.social_identity_not_found')
    expect(await linkedTo(other)).toContain(theirs)
  })

  it('refuses the last way into the account, which stays linked', async () => {
    const account = await operator()

    await linked(account)

// turystack:if sign_in_password || sign_in_code
    // The account of whoever only ever signed in with a provider.
    await testRun().changeRow('iam_user', account.user_id, {
// turystack:if sign_in_email_code
      email_verified_at: null,
// turystack:end
// turystack:if sign_in_password
      password_hash: null,
// turystack:end
// turystack:if sign_in_phone_code
      phone_verified_at: null,
// turystack:end
    })

// turystack:end
    const [last, ...others] = await linkedTo(account)

    for (const other of others) {
      await requestAs(
        account,
        'backoffice',
        'DELETE',
        `user-social-identities/${other}`,
      ).expect(200)
    }

    const refused = await requestAs(
      account,
      'backoffice',
      'DELETE',
      `user-social-identities/${last}`,
    ).expect(409)

    expect(refused.body.code).toBe('iam.last_sign_in_method')
    expect(await linkedTo(account)).toEqual([
      last,
    ])
  })
})
