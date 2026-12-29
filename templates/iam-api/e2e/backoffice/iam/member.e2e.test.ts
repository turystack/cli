// turystack:file-if company
import { randomUUID } from 'node:crypto'

import { describe, expect, it } from 'vitest'

import {
// turystack:if account_form
  join,
// turystack:end
  operator,
  requestAs,
} from '../../support/harness.js'

describe('backoffice members (e2e)', () => {
  it('finds who joined, gives them another role and removes them, whose access ends at once @backoffice.listMembers:default @backoffice.getMember:default @backoffice.changeMemberRole:default @backoffice.getMemberImpact:default @backoffice.removeMember:default', async () => {
    const staff = await operator()
// turystack:if account_form
    const member = await join(staff, 'operator', 'backoffice')
// turystack:else
    const member = await operator()
// turystack:end
    const listed = await requestAs(staff, 'backoffice', 'GET', 'members')
      .query({
        search: `=${member.__PRIMARY_CONTACT__}`,
      })
      .expect(200)

    expect(listed.body.data).toEqual([
      expect.objectContaining({
        role: expect.objectContaining({
          key: 'operator',
        }),
        user: expect.objectContaining({
          __PRIMARY_CONTACT__: member.__PRIMARY_CONTACT__,
          user_id: member.user_id,
        }),
      }),
    ])

    const path = `members/${listed.body.data[0].membership_id}`
    const read = await requestAs(staff, 'backoffice', 'GET', path).expect(200)

    expect(read.body.can).toEqual({
      change_role: {
        allowed: true,
        reason: null,
      },
      delete: {
        allowed: true,
        reason: null,
      },
    })

    const reader = await operator(`reader-${randomUUID().slice(0, 8)}`, {
      keys: [
        'backoffice:member.read',
        'backoffice:profile.read',
      ],
    })
    const readerProfile = await requestAs(
      reader,
      'backoffice',
      'GET',
      'profile',
    ).expect(200)
    const roleId = readerProfile.body.role.role_id

    await requestAs(staff, 'backoffice', 'POST', `${path}:change-role`)
      .send({
        role_id: roleId,
      })
      .expect(200)

    const profile = await requestAs(
      member,
      'backoffice',
      'GET',
      'profile',
    ).expect(200)

    expect(profile.body.role.role_id).toBe(roleId)

    const impact = await requestAs(
      staff,
      'backoffice',
      'GET',
      `${path}/impact?action=delete`,
    ).expect(200)

    expect(impact.body).toMatchObject({
      blocking: [],
      impacted: [
        {
          count: 1,
          kind: 'session',
        },
      ],
      reversible: true,
    })

    await requestAs(staff, 'backoffice', 'DELETE', path).expect(204)
    await requestAs(member, 'backoffice', 'GET', 'profile').expect(401)
    await requestAs(staff, 'backoffice', 'GET', path).expect(404)
  })
})
