import { describe, expect } from 'vitest'

import { ContextModule } from '@turystack/nestjs-context'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { withDatabase } from '@turystack/nestjs-testing/database'

import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { iamTables } from '__SCOPE__/iam'

import { auditTables } from '@/database.tables.js'
import type { AuditEventReader } from '@/database.readers.js'
import {
  auditEventIn,
// turystack:if company
  organizationIn,
// turystack:end
} from '@/support/test/audit-scene.js'

const databaseTest = withDatabase({
  imports: [
    PublisherTestingModule.register({
      project: 'audit',
    }),
    ContextModule.register(),
  ],
  providers: [],
  relationsResolver: databaseRelations,
  schemaResolver: databaseSchema,
  tables: {
    ...iamTables,
    ...auditTables,
  },
})

describe('the readers of the history', () => {
  databaseTest(
    'the operator and the system read it whole',
    async ({ database }) => {
      const auditEvent = await auditEventIn(database)
      const readers: AuditEventReader[] = [
        {
          kind: 'operator',
        },
        {
          kind: 'system',
        },
      ]

      for (const reader of readers) {
        expect(
          await database.repository('audit_event').findMany({
            reader,
            where: (fields, { eq }) =>
              eq(fields.audit_event_id, auditEvent.audit_event_id),
          }),
        ).toHaveLength(1)
      }
    },
  )
// turystack:if company

  databaseTest(
    'the team reads its own organization alone, and no account action',
    async ({ database }) => {
      const acme = await organizationIn(database, 'Acme')
      const globex = await organizationIn(database, 'Globex')
      const own = await auditEventIn(database, {
        organization_id: acme.organization_id,
      })

      await auditEventIn(database, {
        organization_id: globex.organization_id,
      })
      await auditEventIn(database)

      const found = await database.repository('audit_event').findMany({
        reader: {
          kind: 'team',
          organization_id: acme.organization_id,
        },
      })

      expect(found.map((row) => row.audit_event_id)).toEqual([
        own.audit_event_id,
      ])
    },
  )
// turystack:end
})
