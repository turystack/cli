// turystack:file-if company
import { randomUUID } from 'node:crypto'

import { describe, expect, it } from 'vitest'

import { testRun } from '@turystack/nestjs-testing/e2e'

import {
  join,
  organizationOf,
  requestAs,
  type Session,
  signUp,
} from '../../support/harness.js'

// The run's own rows are dated in the past, apart from the ones its sign-ups wrote today.
const SEEDED = '<2026-09-08T00:00:00Z'

async function roleRenamed(owner: Session, name: string): Promise<string> {
  const [auditEvent] = await testRun().seed<{ audit_event_id: string }>(
    'audit_event',
    [
      {
        action: 'role_updated',
        actor_kind: 'user',
        actor_user_id: owner.user_id,
        changes: {
          name: {
            after: name,
            before: 'Support',
          },
        },
        client: 'console',
        correlation_code: null,
        fact_reference: `role_updated:${randomUUID()}`,
        ip_address: '189.40.12.77',
        occurred_at: new Date('2026-09-07T09:41:33.000Z'),
        organization_id: await organizationOf(owner),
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

describe('console audit events (e2e)', () => {
  it('lists the history of the organization alone, finds it by name and reads one action @console.listAuditEvents:default @console.getAuditEvent:default', async () => {
    const owner = await signUp()
    const other = await signUp()
    const mine = await roleRenamed(owner, 'Customer care')
    const theirs = await roleRenamed(other, 'Customer care')
    const listed = await requestAs(owner, 'console', 'GET', 'audit-events')
      .query({
        action: 'role_updated',
        occurred_at: SEEDED,
        search: 'customer',
      })
      .expect(200)
    const read = await requestAs(
      owner,
      'console',
      'GET',
      `audit-events/${mine}`,
    ).expect(200)

    expect(listed.body.data).toEqual([
      expect.objectContaining({
        action: 'role_updated',
        actor: expect.objectContaining({
          user_id: owner.user_id,
        }),
        audit_event_id: mine,
      }),
    ])
    expect(read.body.changes).toEqual({
      name: {
        after: 'Customer care',
        before: 'Support',
      },
    })

    await requestAs(
      owner,
      'console',
      'GET',
      `audit-events/${theirs}`,
    ).expect(404)
  })

  it('keeps the history from a member, who holds no key to it', async () => {
    const owner = await signUp()
    const member = await join(owner)

    await requestAs(member, 'console', 'GET', 'audit-events').expect(403)
  })
})
