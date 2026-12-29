import { describe, expect } from 'vitest'

import { ContextModule } from '@turystack/nestjs-context'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { withDatabase } from '@turystack/nestjs-testing/database'

import {
  databaseRelations,
  databaseSchema,
} from '__SCOPE__/database'
import { iamTables } from '__SCOPE__/iam'

import { auditTables } from '@/database.tables.js'
import { namedSubject, sessionOriginOf } from '@/support/audit-subject.names.js'

import {
  auditEventIn,
  personIn,
  roleIn,
  sessionIn,
} from '@/support/test/audit-scene.js'
import { SYSTEM } from '@/support/test/audit-scene.constants.js'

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

describe('namedSubject', () => {
  databaseTest(
    'adds the name of the person and of the role, before and after, to the ids it had',
    async ({ database }) => {
      const ana = await personIn(database, 'Ana Ribeiro')
      const member = await roleIn(database, 'Member')
      const admin = await roleIn(database, 'Admin')
      const auditEvent = await auditEventIn(database, {
        action: 'member_role_changed',
        changes: {
          role_id: {
            after: admin.role_id,
            before: member.role_id,
          },
        },
        subject: {
          role_id: admin.role_id,
          user_id: ana.user_id,
        },
      })
      const [named] = await database.repository('audit_event').updateMany({
        ...SYSTEM,
        data: {
          subject: namedSubject(),
        },
        where: (fields, { eq }) =>
          eq(fields.audit_event_id, auditEvent.audit_event_id),
      })

      expect(named?.subject).toEqual({
        person_name: 'Ana Ribeiro',
        previous_role_key: member.key,
        previous_role_name: 'Member',
        role_id: admin.role_id,
        role_key: admin.key,
        role_name: 'Admin',
        user_id: ana.user_id,
      })
    },
  )

  databaseTest(
    'leaves out a name nobody holds',
    async ({ database }) => {
      const auditEvent = await auditEventIn(database, {
        subject: {
          email: 'bia@acme.test',
        },
      })
      const [named] = await database.repository('audit_event').updateMany({
        ...SYSTEM,
        data: {
          subject: namedSubject(),
        },
        where: (fields, { eq }) =>
          eq(fields.audit_event_id, auditEvent.audit_event_id),
      })

      expect(named?.subject).toEqual({
        email: 'bia@acme.test',
      })
    },
  )
})

describe('sessionOriginOf', () => {
  databaseTest(
    'reads the address and the agent of the session of the row',
    async ({ database }) => {
      const ana = await personIn(database, 'Ana Ribeiro')
      const session = await sessionIn(database, ana.user_id)
      const auditEvent = await auditEventIn(database, {
        action: 'session_created',
        actor_kind: 'operator',
        actor_user_id: ana.user_id,
        session_id: session.session_id,
      })
      const [located] = await database.repository('audit_event').updateMany({
        ...SYSTEM,
        data: {
          ip_address: sessionOriginOf('ip_address'),
          user_agent: sessionOriginOf('user_agent'),
        },
        where: (fields, { eq }) =>
          eq(fields.audit_event_id, auditEvent.audit_event_id),
      })

      expect(located).toMatchObject({
        ip_address: '189.40.12.77',
        user_agent: 'Mozilla/5.0',
      })
    },
  )
})
