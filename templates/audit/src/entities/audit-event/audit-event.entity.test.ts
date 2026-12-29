import { describe, expect, it } from 'vitest'

import type { AuditRow } from '@turystack/nestjs-audit'

import {
  AuditEvent,
  auditEventSchema,
  mockAuditEvent,
} from '@/entities/audit-event/index.js'

describe('AuditEvent', () => {
  it('is built from a row its schema accepts', () => {
    const auditEvent = mockAuditEvent()

    expect(
      auditEventSchema.parse({
        ...auditEvent,
      }),
    ).toEqual({
      ...auditEvent,
    })
  })

  describe('fromTrail', () => {
    it('keeps what the row of a fact says, under the columns of the table', () => {
      const auditEvent = mockAuditEvent()
      const row: AuditRow = {
        action: auditEvent.action,
        actor_kind: auditEvent.actor_kind,
        actor_user_id: auditEvent.actor_user_id,
        audit_event_id: auditEvent.audit_event_id,
        changes: {},
        client: auditEvent.client,
        correlation_id: auditEvent.correlation_code,
        fact_reference: auditEvent.fact_reference,
        ip_address: auditEvent.ip_address,
        is_test: false,
        occurred_at: auditEvent.occurred_at,
        organization_id: null,
        scope: {},
        session_id: auditEvent.session_id,
        subject: auditEvent.subject,
        user_agent: auditEvent.user_agent,
        workspace_id: null,
      }

      expect(AuditEvent.fromTrail(row)).toEqual({
        action: auditEvent.action,
        actor_kind: auditEvent.actor_kind,
        actor_user_id: auditEvent.actor_user_id,
        changes: {},
        client: auditEvent.client,
        correlation_code: auditEvent.correlation_code,
        fact_reference: auditEvent.fact_reference,
        ip_address: auditEvent.ip_address,
        occurred_at: auditEvent.occurred_at,
// turystack:if company
        organization_id: null,
// turystack:end
        session_id: auditEvent.session_id,
        subject: auditEvent.subject,
        user_agent: auditEvent.user_agent,
// turystack:if workspaces
        workspace_id: null,
// turystack:end
      })
    })
  })

  describe('describe', () => {
    it('shows who acted by their name, never the session nor the reference of the fact', () => {
      const auditEvent = mockAuditEvent()
      const actor = {
        name: 'Ana Ribeiro',
        user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
      } as const
// turystack:if company
      const organization = {
        name: 'Acme',
        organization_id: 'org_00UTbS6uO030GzsnP45TGzmy',
      } as const
// turystack:end

      expect(
        AuditEvent.describe({
          ...auditEvent,
          actor_user: actor,
// turystack:if company
          organization,
// turystack:end
        }),
      ).toEqual({
        action: 'role_updated',
        actor,
        actor_kind: 'user',
        audit_event_id: auditEvent.audit_event_id,
        changes: auditEvent.changes,
        client: 'backoffice',
        correlation_code: auditEvent.correlation_code,
        ip_address: '189.40.12.77',
        occurred_at: auditEvent.occurred_at,
// turystack:if company
        organization,
// turystack:end
        subject: auditEvent.subject,
        user_agent: auditEvent.user_agent,
      })
    })

    it('shows nobody for a row no person wrote', () => {
      expect(
        AuditEvent.describe({
          ...mockAuditEvent({
            actor_kind: 'system',
            actor_user_id: null,
            client: null,
          }),
          actor_user: null,
// turystack:if company
          organization: null,
// turystack:end
        }),
      ).toMatchObject({
        actor: null,
        actor_kind: 'system',
        client: null,
      })
    })
  })
})
