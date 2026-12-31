// turystack:if company
import { assert, describe, expect, it } from 'vitest'

import { testRun } from '@turystack/nestjs-testing/e2e'

import { wrongAccess } from '../support/access.js'
import {
  joinAnother,
  operator,
  requestAs,
  signIn,
  signInRefusal,
  signUp,
} from '../support/harness.js'

const FORBIDDEN = '403 access.forbidden'
// turystack:else
import { describe, expect, it } from 'vitest'

import { wrongAccess } from '../support/access.js'
import { signInRefusal, signUp } from '../support/harness.js'
// turystack:end

describe('who reaches the auth operations (e2e)', () => {
  it('opens every operation to who did not sign in', async () => {
    await expect(wrongAccess('auth')).resolves.toEqual([])
  })
})

describe('who enters each application (e2e)', () => {
// turystack:if company
  it('refuses the console to who is only an operator of the platform', async () => {
    const person = await operator()

    expect(await signInRefusal(person, 'console')).toBe(FORBIDDEN)
  })

  it('refuses the backoffice to who only belongs to an organization', async () => {
    expect(await signInRefusal(await signUp(), 'backoffice')).toBe(FORBIDDEN)
  })

  it('opens both to an operator who belongs to an organization too', async () => {
    const owner = await signUp()
    const person = await operator()

    await joinAnother(owner, person)

// turystack:if sign_in_password
    assert(person.password, 'the operator came without a password')

    const account = {
      ...person,
      password: person.password,
    }
// turystack:else
    const account = person
// turystack:end
    const console = await signIn(account, 'console')
    const backoffice = await signIn(account, 'backoffice')

    expect(console.user_id).toBe(person.user_id)
    expect(backoffice.user_id).toBe(person.user_id)
  })

  it('closes the whole console, and says no more, to a session whose last organization is gone', async () => {
    const person = await signUp()
    const [membership] = await testRun().findRows<{
      membership_id: string
    }>('iam_membership', {
      user_id: person.user_id,
    })

    assert(membership, 'the person holds no membership')
    await requestAs(person, 'console', 'GET', 'profile').expect(200)
    await testRun().changeRow('iam_membership', membership.membership_id, {
      status: 'suspended',
    })

    const answers = await Promise.all(
      [
        'profile',
        'organizations',
        'sessions',
      ].map((path) => requestAs(person, 'console', 'GET', path)),
    )

    expect(answers.map(({ body, status }) => `${status} ${body.code}`)).toEqual([
      FORBIDDEN,
      FORBIDDEN,
      FORBIDDEN,
    ])
    expect(await signInRefusal(person, 'console')).toBe(FORBIDDEN)
  })
// turystack:else
  it('refuses the backoffice to who is not of the team', async () => {
    expect(await signInRefusal(await signUp(), 'backoffice')).toBe(
      '403 access.forbidden',
    )
  })
// turystack:end
})
