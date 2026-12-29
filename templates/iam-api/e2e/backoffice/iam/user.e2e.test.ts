import { describe, expect, it } from 'vitest'

import {
  join,
  operator,
  organizationOf,
  requestAs,
  signUp,
} from '../../support/harness.js'

describe('backoffice users (e2e)', () => {
  it('finds a person by their contact, never with a hash, and reads where they belong @backoffice.listUsers:default @backoffice.getUser:default @backoffice.listUserMemberships:default', async () => {
    const staff = await operator()
    const owner = await signUp()
    const person = await join(owner)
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
    const memberships = await requestAs(
      staff,
      'backoffice',
      'GET',
      `users/${person.user_id}/memberships`,
    ).expect(200)

    expect(listed.body.data).toEqual([
      expect.objectContaining({
        __PRIMARY_CONTACT__: person.__PRIMARY_CONTACT__,
        user_id: person.user_id,
      }),
    ])
// turystack:if sign_in_password
    expect(listed.body.data[0]).not.toHaveProperty('password_hash')
// turystack:end
    expect(read.body.__PRIMARY_CONTACT__).toBe(person.__PRIMARY_CONTACT__)
    expect(memberships.body.data).toEqual([
      expect.objectContaining({
        organization: expect.objectContaining({
          organization_id: await organizationOf(owner),
        }),
        role: expect.objectContaining({
          key: 'member',
        }),
      }),
    ])
  })
})
