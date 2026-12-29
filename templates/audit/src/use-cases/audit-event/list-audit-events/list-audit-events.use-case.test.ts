import { describe, expect } from 'vitest'

import { ContextModule } from '@turystack/nestjs-context'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import {
  type DatabaseCase,
  withDatabase,
} from '@turystack/nestjs-testing/database'
import { queryToDateRange } from '@turystack/query-dsl'

import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { iamTables } from '__SCOPE__/iam'

import { auditTables } from '@/database.tables.js'
import type { AuditEventReader } from '@/database.readers.js'
import type { AuditEventListQuery } from '@/entities/audit-event/index.js'
import {
  auditEventIn,
// turystack:if company
  organizationIn,
// turystack:end
  personIn,
} from '@/support/test/audit-scene.js'
import { SYSTEM } from '@/support/test/audit-scene.constants.js'
import { ListAuditEventsUseCase } from '@/use-cases/audit-event/list-audit-events/index.js'

const databaseTest = withDatabase({
  imports: [
    PublisherTestingModule.register({
      project: 'audit',
    }),
    ContextModule.register(),
  ],
  providers: [
    ListAuditEventsUseCase,
  ],
  relationsResolver: databaseRelations,
  schemaResolver: databaseSchema,
  tables: {
    ...iamTables,
    ...auditTables,
  },
})

const EARLIER = new Date('2026-09-01T12:00:00.000Z')
const LATER = new Date('2026-09-09T12:00:00.000Z')

function list(
  database: DatabaseCase,
  query: Partial<AuditEventListQuery> = {},
  reader: AuditEventReader = SYSTEM.reader,
) {
  return database.get(ListAuditEventsUseCase).execute(
    {
      query: {
        pagination: {
          limit: 20,
          mode: 'page',
          page: 1,
        },
        sort: [
          {
            direction: 'desc',
            field: 'occurred_at',
          },
        ],
        ...query,
      },
    },
    {
      reader,
    },
  )
}

function searchOf(term: string): AuditEventListQuery['search'] {
  return {
    fields: [
      'name',
    ],
    mode: 'contains',
    term,
  }
}

describe('ListAuditEventsUseCase', () => {
  databaseTest(
    'reads a page, newest first, each action with who did it',
    async ({ database }) => {
      const ana = await personIn(database, 'Ana Ribeiro')
      const older = await auditEventIn(database, {
        occurred_at: EARLIER,
      })
      const newer = await auditEventIn(database, {
        actor_kind: 'user',
        actor_user_id: ana.user_id,
        occurred_at: LATER,
      })
      const page = await list(database)

      expect(page.data.map((row) => row.audit_event_id)).toEqual([
        newer.audit_event_id,
        older.audit_event_id,
      ])
      expect(page.data[0]?.actor?.name).toBe('Ana Ribeiro')
      expect(page.data[1]?.actor).toBeNull()
    },
  )

  databaseTest(
    'narrows by action and by the period asked',
    async ({ database }) => {
      const deleted = await auditEventIn(database, {
        action: 'role_deleted',
        occurred_at: LATER,
      })

      await auditEventIn(database, {
        action: 'role_deleted',
        occurred_at: EARLIER,
      })
      await auditEventIn(database, {
        occurred_at: LATER,
      })

      const page = await list(database, {
        action: {
          operator: 'in',
          values: [
            'role_deleted',
          ],
        },
        occurred_at: queryToDateRange('>=2026-09-08T00:00:00.000Z'),
      })

      expect(page.data.map((row) => row.audit_event_id)).toEqual([
        deleted.audit_event_id,
      ])
    },
  )

  databaseTest(
    'finds an action by who did it or by the name of what was touched',
    async ({ database }) => {
      const ana = await personIn(database, 'Ana Ribeiro')
      const byAna = await auditEventIn(database, {
        actor_kind: 'user',
        actor_user_id: ana.user_id,
        subject: {},
      })
      const aboutBia = await auditEventIn(database, {
        subject: {
          person_name: 'Bia Souza',
        },
      })
      const idsOf = async (term: string) =>
        (
          await list(database, {
            search: searchOf(term),
          })
        ).data.map((row) => row.audit_event_id)

      expect(await idsOf('ribeiro')).toEqual([
        byAna.audit_event_id,
      ])
      expect(await idsOf('souza')).toEqual([
        aboutBia.audit_event_id,
      ])
      expect(await idsOf('nobody')).toEqual([])
    },
  )
// turystack:if company

  databaseTest(
    'narrows to an organization, and gives a team its own alone whatever it asks',
    async ({ database }) => {
      const acme = await organizationIn(database, 'Acme')
      const globex = await organizationIn(database, 'Globex')
      const own = await auditEventIn(database, {
        organization_id: acme.organization_id,
      })

      await auditEventIn(database, {
        organization_id: globex.organization_id,
      })

      const query = {
        organization_id: {
          operator: 'in',
          values: [
            globex.organization_id,
          ],
        },
      } as const satisfies Partial<AuditEventListQuery>
      const team: AuditEventReader = {
        kind: 'team',
        organization_id: acme.organization_id,
      }
      const platform = await list(database, query)

      expect(platform.data.map((row) => row.organization?.name)).toEqual([
        'Globex',
      ])
      expect((await list(database, query, team)).data).toEqual([])
      expect(
        (await list(database, {}, team)).data.map((row) => row.audit_event_id),
      ).toEqual([
        own.audit_event_id,
      ])
    },
  )
// turystack:end
})
