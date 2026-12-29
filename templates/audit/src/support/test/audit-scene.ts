import type { DatabaseCase } from '@turystack/nestjs-testing/database'
import type { PrefixedId } from '@turystack/fields/id'
import { omit } from '@turystack/utils'

import {
  type AuditEventRow,
  mockAuditEvent,
} from '@/entities/audit-event/index.js'
import { SYSTEM } from '@/support/test/audit-scene.constants.js'

let sequence = 0

/** A person of the product, by the name the history shows. */
export async function personIn(
  database: DatabaseCase,
  name: string,
): Promise<{
  user_id: PrefixedId<'usr'>
}> {
  sequence += 1

  return database.repository('iam_user').insert(
    {
// turystack:if email_required
      email: `person-${sequence}@audit.test`,
// turystack:end
      name,
// turystack:if phone_required
      phone: `+55489999${String(sequence).padStart(5, '0')}`,
// turystack:end
    },
    SYSTEM,
  )
}
// turystack:if company

export async function organizationIn(
  database: DatabaseCase,
  name: string,
): Promise<{
  organization_id: PrefixedId<'org'>
}> {
  sequence += 1

  return database.repository('iam_organization').insert(
    {
      kind: 'customer',
      name,
      slug: `audit-${sequence}`,
    },
    SYSTEM,
  )
}
// turystack:end

export async function roleIn(
  database: DatabaseCase,
  name: string,
): Promise<{
  key: string
  role_id: PrefixedId<'rol'>
}> {
  sequence += 1

  return database.repository('iam_role').insert(
    {
      key: `audit-${sequence}`,
// turystack:if company
      kind: 'environment',
// turystack:else
      audience: 'platform',
// turystack:end
      name,
// turystack:if company
      organization_id: null,
// turystack:end
    },
    SYSTEM,
  )
}

export async function sessionIn(
  database: DatabaseCase,
  userId: PrefixedId<'usr'>,
): Promise<{
  session_id: PrefixedId<'ses'>
}> {
  sequence += 1

  return database.repository('iam_session').insert(
    {
      client: 'backoffice',
      expires_at: new Date('2100-01-01T00:00:00.000Z'),
      ip_address: '189.40.12.77',
      last_used_at: new Date('2026-09-07T09:41:33.000Z'),
      method: '__SESSION_METHOD__',
      refresh_token_hash: `audit-${sequence}` as never,
      status: 'active',
      user_agent: 'Mozilla/5.0',
      user_id: userId,
    },
    SYSTEM,
  )
}

/** One action of the history, written by nobody unless told. */
export async function auditEventIn(
  database: DatabaseCase,
  overrides: Partial<AuditEventRow> = {},
) {
  sequence += 1

  const auditEvent = mockAuditEvent({
    actor_kind: 'system',
    actor_user_id: null,
    client: null,
    fact_reference: `role_updated:${sequence}`,
    ip_address: null,
// turystack:if company
    organization_id: null,
// turystack:end
    session_id: null,
    user_agent: null,
    ...overrides,
  })

  return database.repository('audit_event').insert(
    omit(auditEvent, [
      'audit_event_id',
      'created_at',
      'updated_at',
    ]),
    SYSTEM,
  )
}
