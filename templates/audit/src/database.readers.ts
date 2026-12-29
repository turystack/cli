import type { ReaderOf } from '@turystack/nestjs-context'
// turystack:if company
import { defineReaders, type PrefixedId } from '@turystack/nestjs-database'
// turystack:else
import { defineReaders } from '@turystack/nestjs-database'
// turystack:end

import { tables } from '__SCOPE__/database'

// turystack:if company
/**
 * The history: the team sees its own organization's, the platform's operator
 * sees every one, and the system is who writes it.
 */
export const auditEventReaders = defineReaders(tables.audit_event, {
  operator: () => undefined,
  system: () => undefined,
  team: (fields, reader, { eq }) =>
    eq(fields.organization_id, reader.organization_id as PrefixedId<'org'>),
})

export type AuditEventReader = ReaderOf<'operator' | 'system' | 'team'>
// turystack:else
/** The history: the platform's operator sees it whole, and the system is who writes it. */
export const auditEventReaders = defineReaders(tables.audit_event, {
  operator: () => undefined,
  system: () => undefined,
})

export type AuditEventReader = ReaderOf<'operator' | 'system'>
// turystack:end
