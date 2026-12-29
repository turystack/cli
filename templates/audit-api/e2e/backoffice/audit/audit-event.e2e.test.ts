import { randomUUID } from 'node:crypto'

import { describe, expect, it } from 'vitest'

import { testRun } from '@turystack/nestjs-testing/e2e'

import {
  operator,
  operatorWithoutKeys,
// turystack:if company
  organizationOf,
// turystack:end
  requestAs,
// turystack:if company
  signUp,
// turystack:end
} from '../../support/harness.js'

// The run's own rows are dated in the past, apart from the ones its sign-ins wrote today.
const SEEDED = '<2026-09-08T00:00:00Z'

async function roleRenamed(
  actorUserId: string,
  name: string,
// turystack:if company
  organizationId: string | null = null,
// turystack:end
): Promise<string> {
  const [auditEvent] = await testRun().seed<{ audit_event_id: string }>(
    'audit_event',
    [
      {
        action: 'role_updated',
        actor_kind: 'operator',
        actor_user_id: actorUserId,
        changes: {
          name: {
            after: name,
            before: 'Support',
          },
        },
        client: 'backoffice',
        correlation_code: null,
        fact_reference: `role_updated:${randomUUID()}`,
        ip_address: '189.40.12.77',
        occurred_at: new Date('2026-09-07T09:41:33.000Z'),
// turystack:if company
        organization_id: organizationId,
// turystack:end
        session_id: null,
        subject: {
          name,
        },
        user_agent: 'Mozilla/5.0',
// turystack:if workspaces
        workspace_id: null,
// turystack:end
      },
    ],
  )

  return String(auditEvent?.audit_event_id)
}

describe('backoffice audit events (e2e)', () => {
  it('finds an action by the name of what it touched, and reads it @backoffice.listAuditEvents:default @backoffice.getAuditEvent:default', async () => {
    const staff = await operator()
    const name = `Care ${randomUUID().slice(0, 8)}`
    const renamed = await roleRenamed(staff.user_id, name)
    const listed = await requestAs(staff, 'backoffice', 'GET', 'audit-events')
      .query({
        action: 'role_updated',
        occurred_at: SEEDED,
        search: `=${name}`,
      })
      .expect(200)
    const read = await requestAs(
      staff,
      'backoffice',
      'GET',
      `audit-events/${renamed}`,
    ).expect(200)

    expect(listed.body.data).toEqual([
      expect.objectContaining({
        action: 'role_updated',
        actor: expect.objectContaining({
          user_id: staff.user_id,
        }),
        audit_event_id: renamed,
      }),
    ])
    expect(read.body.changes).toEqual({
      name: {
        after: name,
        before: 'Support',
      },
    })
  })

// turystack:if company
  it('narrows the platform to one organization', async () => {
    const staff = await operator()
    const owner = await signUp()
    const organizationId = await organizationOf(owner)
    const renamed = await roleRenamed(
      staff.user_id,
      'Customer care',
      organizationId,
    )
    const listed = await requestAs(staff, 'backoffice', 'GET', 'audit-events')
      .query({
        occurred_at: SEEDED,
        organization_id: organizationId,
      })
      .expect(200)

    expect(listed.body.data).toEqual([
      expect.objectContaining({
        audit_event_id: renamed,
        organization: expect.objectContaining({
          organization_id: organizationId,
        }),
      }),
    ])
  })

// turystack:end
  it('keeps the history from an operator with no key to it', async () => {
    const staff = await operatorWithoutKeys()

    await requestAs(staff, 'backoffice', 'GET', 'audit-events').expect(403)
  })
})
