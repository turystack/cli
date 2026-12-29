import { type SQL, sql } from 'drizzle-orm'

import { tables } from '__SCOPE__/database'

import type { AuditEventRow } from '@/entities/audit-event/index.js'

const auditEvent = tables.audit_event
const role = tables.iam_role
const session = tables.iam_session
const user = tables.iam_user

const PERSON = sql`${auditEvent.subject}->>'user_id'`
const ROLE = sql`${auditEvent.subject}->>'role_id'`
const PREVIOUS_ROLE = sql`${auditEvent.changes}->'role_id'->>'before'`

// turystack:if localized_content
// A name is kept in every language: the trail says the one it was written in.
const ROLE_FIELDS = {
  key: role.key,
  name: sql`${role.name}->>'$ref'`,
}

function roleFieldOf(field: keyof typeof ROLE_FIELDS, roleId: SQL): SQL {
  return sql`(select ${ROLE_FIELDS[field]} from ${role} where ${role.role_id} = ${roleId})`
}
// turystack:else
function roleFieldOf(field: 'key' | 'name', roleId: SQL): SQL {
  return sql`(select ${role[field]} from ${role} where ${role.role_id} = ${roleId})`
}
// turystack:end

// The repository takes an expression where the column's value goes; only its type says otherwise.
/** The subject with the names it lacks, read now: the person's, and the role's before and after. */
export function namedSubject(): AuditEventRow['subject'] {
  return sql`${auditEvent.subject} || jsonb_strip_nulls(jsonb_build_object(
    'person_name', (select ${user.name} from ${user} where ${user.user_id} = ${PERSON}),
    'previous_role_key', ${roleFieldOf('key', PREVIOUS_ROLE)},
    'previous_role_name', ${roleFieldOf('name', PREVIOUS_ROLE)},
    'role_key', ${roleFieldOf('key', ROLE)},
    'role_name', ${roleFieldOf('name', ROLE)}
  ))` as unknown as AuditEventRow['subject']
}

/** Where a sign-in came from, read off the session it opened: its fact carries neither. */
export function sessionOriginOf(
  field: 'ip_address' | 'user_agent',
): AuditEventRow['ip_address'] {
  return sql`(select ${session[field]} from ${session} where ${session.session_id} = ${auditEvent.session_id})` as unknown as AuditEventRow['ip_address']
}
