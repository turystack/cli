import { describe, expect } from 'vitest'

import { ContextModule } from '@turystack/nestjs-context'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { withDatabase } from '@turystack/nestjs-testing/database'

import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { iamTables } from '__SCOPE__/iam'

import { auditTables } from '@/database.tables.js'
import { auditExceptions } from '@/support/audit.exceptions.js'

import {
  auditEventIn,
// turystack:if company
  organizationIn,
// turystack:end
  personIn,
} from '@/support/test/audit-scene.js'
import { SYSTEM } from '@/support/test/audit-scene.constants.js'
import { GetAuditEventUseCase } from '@/use-cases/audit-event/get-audit-event/index.js'

const databaseTest = withDatabase({
  imports: [
    PublisherTestingModule.register({
      project: 'audit',
    }),
    ContextModule.register(),
  ],
  providers: [
    GetAuditEventUseCase,
  ],
  relationsResolver: databaseRelations,
  schemaResolver: databaseSchema,
  tables: {
    ...iamTables,
    ...auditTables,
  },
})

describe('GetAuditEventUseCase', () => {
  databaseTest(
    'reads one action with the name of who acted',
    async ({ database }) => {
      const ana = await personIn(database, 'Ana Ribeiro')
      const auditEvent = await auditEventIn(database, {
        actor_kind: 'operator',
        actor_user_id: ana.user_id,
      })

      expect(
        await database.get(GetAuditEventUseCase).execute(
          {
            audit_event_id: auditEvent.audit_event_id,
          },
          SYSTEM,
        ),
      ).toMatchObject({
        action: 'role_updated',
        actor: {
          name: 'Ana Ribeiro',
          user_id: ana.user_id,
        },
        audit_event_id: auditEvent.audit_event_id,
        changes: auditEvent.changes,
      })
    },
  )

  databaseTest(
    'refuses an action that is not there',
    async ({ database }) => {
      await expect(
        database.get(GetAuditEventUseCase).execute(
          {
            audit_event_id: 'aud_00UWauBjR4QwttuXXK4Z19qT',
          },
          SYSTEM,
        ),
      ).rejects.toBeInstanceOf(auditExceptions.auditEventNotFound)
    },
  )
// turystack:if company

  databaseTest(
    'answers the action of another organization as one that is not there',
    async ({ database }) => {
      const acme = await organizationIn(database, 'Acme')
      const globex = await organizationIn(database, 'Globex')
      const auditEvent = await auditEventIn(database, {
        organization_id: globex.organization_id,
      })

      await expect(
        database.get(GetAuditEventUseCase).execute(
          {
            audit_event_id: auditEvent.audit_event_id,
          },
          {
            reader: {
              kind: 'team',
              organization_id: acme.organization_id,
            },
          },
        ),
      ).rejects.toBeInstanceOf(auditExceptions.auditEventNotFound)
    },
  )
// turystack:end
})
