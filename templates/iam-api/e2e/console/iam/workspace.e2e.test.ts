// turystack:file-if workspaces
import { describe, expect, it } from 'vitest'

import {
// turystack:if invite_workspace_choice
  invite,
// turystack:end
  organizationOf,
  requestAs,
  signUp,
// turystack:if invite_workspace_choice
  uniqueEmail,
// turystack:end
} from '../../support/harness.js'

describe('console workspaces (e2e)', () => {
  it('opens a workspace, renames it and deletes it @console.createWorkspace:default @console.listWorkspaces:default @console.getWorkspace:default @console.updateWorkspace:default @console.getWorkspaceImpact:default @console.deleteWorkspace:default', async () => {
    const owner = await signUp()

    await requestAs(
      owner,
      'console',
      'PATCH',
      `organizations/${await organizationOf(owner)}`,
    )
      .send({
        workspace_mode: 'multi',
      })
      .expect(200)

    const created = await requestAs(owner, 'console', 'POST', 'workspaces')
      .send({
        name: 'Financeiro',
      })
      .expect(201)
    const path = `workspaces/${created.body.workspace_id}`

    expect(created.body).toMatchObject({
      is_default: false,
      slug: 'financeiro',
    })
// turystack:if invite_workspace_choice

    const inviteScene = await invite(owner, uniqueEmail(), {
      workspace_id: created.body.workspace_id,
    })
// turystack:end

    await requestAs(owner, 'console', 'PATCH', path)
      .send({
        name: 'Finanças',
      })
      .expect(200)

    const listed = await requestAs(
      owner,
      'console',
      'GET',
      'workspaces',
    ).expect(200)
    const read = await requestAs(owner, 'console', 'GET', path).expect(200)
    const impact = await requestAs(
      owner,
      'console',
      'GET',
      `${path}/impact?action=delete`,
    ).expect(200)

    expect(listed.body.meta.total_items).toBe(2)
    expect(read.body).toMatchObject({
      can: {
        delete: {
          allowed: true,
        },
      },
      name: 'Finanças',
      slug: 'financeiro',
    })
    expect(impact.body).toMatchObject({
      blocking: [],
// turystack:if invite_workspace_choice
      impacted: [
        {
          count: 1,
          kind: 'invitation',
        },
      ],
// turystack:else
      impacted: [],
// turystack:end
      reversible: false,
    })

    await requestAs(owner, 'console', 'DELETE', path).expect(204)
    await requestAs(owner, 'console', 'GET', path).expect(404)
// turystack:if invite_workspace_choice

    const offer = await requestAs(
      owner,
      'console',
      'GET',
      `invitations/${inviteScene.invitation_id}`,
    ).expect(200)

    expect(offer.body.status).toBe('revoked')
// turystack:end
  })

  it("answers another organization's workspace as not found in every operation", async () => {
    const owner = await signUp()
    const listed = await requestAs(
      await signUp(),
      'console',
      'GET',
      'workspaces',
    ).expect(200)
    const path = `workspaces/${listed.body.data[0].workspace_id}`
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
        'iam.workspace_not_found',
      ]),
    )
  })
})
