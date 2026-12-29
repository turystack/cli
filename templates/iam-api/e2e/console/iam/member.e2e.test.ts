import { describe, expect, it } from 'vitest'

import {
  join,
  requestAs,
  shippedRole,
  signUp,
} from '../../support/harness.js'

describe('console members (e2e)', () => {
  it('finds who joined, gives them another role and removes them, whose access ends at once @console.listMembers:default @console.getMember:default @console.changeMemberRole:default @console.getMemberImpact:default @console.removeMember:default', async () => {
    const owner = await signUp()
    const member = await join(owner)
    const listed = await requestAs(owner, 'console', 'GET', 'members')
      .query({
        search: `=${member.__PRIMARY_CONTACT__}`,
      })
      .expect(200)

    expect(listed.body.data).toEqual([
      expect.objectContaining({
        role: expect.objectContaining({
          key: 'member',
        }),
        user: expect.objectContaining({
          __PRIMARY_CONTACT__: member.__PRIMARY_CONTACT__,
          user_id: member.user_id,
        }),
      }),
    ])

    const path = `members/${listed.body.data[0].membership_id}`
    const read = await requestAs(owner, 'console', 'GET', path).expect(200)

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

    const roleId = await shippedRole(owner, 'admin')

    await requestAs(owner, 'console', 'POST', `${path}:change-role`)
      .send({
        role_id: roleId,
      })
      .expect(200)

    const profile = await requestAs(
      member,
      'console',
      'GET',
      'profile',
    ).expect(200)

    expect(profile.body.role.role_id).toBe(roleId)

    const impact = await requestAs(
      owner,
      'console',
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

    await requestAs(owner, 'console', 'DELETE', path).expect(204)
    await requestAs(member, 'console', 'GET', 'profile').expect(401)
    await requestAs(owner, 'console', 'GET', path).expect(404)
  })

  it("answers another organization's member as not found in every operation", async () => {
    const owner = await signUp()
    const listed = await requestAs(
      await signUp(),
      'console',
      'GET',
      'members',
    ).expect(200)
    const path = `members/${listed.body.data[0].membership_id}`
    const refused = await Promise.all([
      requestAs(owner, 'console', 'GET', path),
      requestAs(owner, 'console', 'GET', `${path}/impact?action=delete`),
      requestAs(owner, 'console', 'POST', `${path}:change-role`).send({
        role_id: await shippedRole(owner, 'admin'),
      }),
      requestAs(owner, 'console', 'DELETE', path),
    ])

    expect(refused.map(({ body, status }) => [
      status,
      body.code,
    ])).toEqual(
      refused.map(() => [
        404,
        'iam.membership_not_found',
      ]),
    )
  })
})
