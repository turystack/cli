import { describe, expect, it } from 'vitest'

import {
// turystack:if company_invite_only
  joinAnother,
// turystack:end
  join,
  organizationOf,
  requestAs,
  signUp,
} from '../../support/harness.js'

describe('console organization (e2e)', () => {
// turystack:if open_sign_up
  it('renames the organization, founds another and deletes the first, the session moving to the one left @console.getOrganization:default @console.updateOrganization:default @console.createOrganization:default @console.listOrganizations:default @console.getOrganizationImpact:default @console.deleteOrganization:default', async () => {
// turystack:else
  it('renames the organization, joins another by invitation and deletes the first, the session moving to the one left @console.getOrganization:default @console.updateOrganization:default @console.listOrganizations:default @console.getOrganizationImpact:default @console.deleteOrganization:default', async () => {
// turystack:end
    const owner = await signUp()
    const organizationId = await organizationOf(owner)
    const path = `organizations/${organizationId}`
    const listed = async () => {
      const { body } = await requestAs(
        owner,
        'console',
        'GET',
        'organizations',
      )
        .query({
          sort: 'created_at',
        })
        .expect(200)

      return (
        body.data as {
          current: boolean
          organization_id: string
        }[]
      ).map((organization) => [
        organization.organization_id,
        organization.current,
      ])
    }

    await join(owner)
    await requestAs(owner, 'console', 'PATCH', path)
      .send({
        name: 'Acme Turismo',
// turystack:if workspaces
        workspace_mode: 'multi',
// turystack:end
      })
      .expect(200)

    const read = await requestAs(owner, 'console', 'GET', path).expect(200)

    expect(read.body).toMatchObject({
      name: 'Acme Turismo',
      status: 'active',
// turystack:if workspaces
      workspace_mode: 'multi',
// turystack:end
    })

// turystack:if open_sign_up
    const created = await requestAs(owner, 'console', 'POST', 'organizations')
      .send({
        name: 'Rota Sul Turismo',
      })
      .expect(201)

    expect(created.body).toMatchObject({
      name: 'Rota Sul Turismo',
      role: {
        key: 'owner',
      },
    })
    const anotherId = created.body.organization_id

    expect(await listed()).toEqual([
      [
        organizationId,
        true,
      ],
      [
        anotherId,
        false,
      ],
    ])

// turystack:else
    const another = await signUp()
    const anotherId = await organizationOf(another)

    await joinAnother(another, owner)
    expect(await listed()).toEqual([
      [
        organizationId,
        true,
      ],
      [
        anotherId,
        false,
      ],
    ])

// turystack:end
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
          kind: 'membership',
        },
      ],
      reversible: false,
    })

    await requestAs(owner, 'console', 'DELETE', path).expect(204)
    expect(await listed()).toEqual([
      [
        anotherId,
        true,
      ],
    ])
  })

  it('answers an organization the session does not act for as not found in every operation', async () => {
    const owner = await signUp()
    const path = `organizations/${await organizationOf(await signUp())}`
    const refused = await Promise.all([
      requestAs(owner, 'console', 'GET', path),
      requestAs(owner, 'console', 'GET', `${path}/impact?action=delete`),
      requestAs(owner, 'console', 'PATCH', path).send({
        name: 'Taken over',
      }),
      requestAs(owner, 'console', 'DELETE', path),
    ])

    expect(refused.map(({ body, status }) => [
      status,
      body.code,
    ])).toEqual(
      refused.map(() => [
        404,
        'iam.organization_not_found',
      ]),
    )
  })
})
