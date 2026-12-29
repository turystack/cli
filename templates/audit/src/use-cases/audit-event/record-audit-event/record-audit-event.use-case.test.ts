import { describe, expect } from 'vitest'

import { ContextModule } from '@turystack/nestjs-context'
import {
  type EventContract,
  SYSTEM_ACTOR,
} from '@turystack/nestjs-events'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { withDatabase } from '@turystack/nestjs-testing/database'

import {
  databaseRelations,
  databaseSchema,
  OTP_CHANNELS,
  OTP_PURPOSES,
} from '__SCOPE__/database'
import {
  iamTables,
  InvitationCreated,
  OtpConsumed,
  RoleDeleted,
  SessionCreated,
} from '__SCOPE__/iam'

import { auditTables } from '@/database.tables.js'
import { mockFactOf } from '@/entities/audit-event/index.js'
import { AuditWorkerModule } from '@/audit-worker.module.js'
import {
// turystack:if company
  organizationIn,
// turystack:end
  personIn,
  roleIn,
  sessionIn,
} from '@/support/test/audit-scene.js'
import { SYSTEM } from '@/support/test/audit-scene.constants.js'
import { RecordAuditEventUseCase } from '@/use-cases/audit-event/record-audit-event/index.js'

const AT = new Date('2026-09-07T09:41:33.000Z')

const databaseTest = withDatabase({
  imports: [
    PublisherTestingModule.register({
      project: 'audit',
    }),
    ContextModule.register(),
    AuditWorkerModule,
  ],
  providers: [],
  relationsResolver: databaseRelations,
  schemaResolver: databaseSchema,
  tables: {
    ...iamTables,
    ...auditTables,
  },
})

function deliveryOf(
  contract: EventContract,
  data: Record<string, unknown>,
  actor: Record<string, unknown> = SYSTEM_ACTOR,
) {
  return {
    event: {
      actor,
      correlation_id: '6f1c2a9e-4b7d-4e0a-9c3f-2d8e5b1a7c40',
      data: mockFactOf(contract, data),
      name: contract.name,
      published_at: AT.toISOString(),
    },
  } as Parameters<RecordAuditEventUseCase['execute']>[0]
}

describe('RecordAuditEventUseCase', () => {
  databaseTest(
    'records a fact once, however many times it is delivered',
    async ({ database }) => {
      const ana = await personIn(database, 'Ana Ribeiro')
      const role = await roleIn(database, 'Support')
      const delivery = deliveryOf(
        RoleDeleted,
        {
          description: null,
          identifier: role.role_id,
          key: role.key,
// turystack:if company
          kind: 'environment',
// turystack:else
          audience: 'platform',
// turystack:end
          name: 'Support',
// turystack:if company
          organization_id: null,
// turystack:end
          role_id: role.role_id,
        },
        {
          ...SYSTEM_ACTOR,
          actor_kind: 'operator',
          actor_user_id: ana.user_id,
          client: 'backoffice',
        },
      )
      const record = database.get(RecordAuditEventUseCase)

      await record.execute(delivery, SYSTEM)
      await record.execute(delivery, SYSTEM)

      const rows = await database.repository('audit_event').findMany(SYSTEM)

      expect(rows).toHaveLength(1)
      expect(rows[0]).toMatchObject({
        action: 'role_deleted',
        actor_kind: 'operator',
        actor_user_id: ana.user_id,
        subject: {
          key: role.key,
          name: 'Support',
          role_id: role.role_id,
        },
      })
    },
  )

  databaseTest(
    'keeps the role as it was called then, though it is renamed and the fact delivered again',
    async ({ database }) => {
// turystack:if company
      const acme = await organizationIn(database, 'Acme')
// turystack:end
      const role = await roleIn(database, 'Support')
      const delivery = deliveryOf(InvitationCreated, {
        accepted_at: null,
        created_at: AT,
// turystack:if invite_to_email
        email: 'bia@acme.test',
// turystack:end
        expires_at: AT,
        identifier: 'ivt_00UTlSh6202t8vJ0IY0zmZdo',
        invitation_id: 'ivt_00UTlSh6202t8vJ0IY0zmZdo',
// turystack:if company
        organization_id: acme.organization_id,
// turystack:end
// turystack:if invite_to_phone && invite_to_email
        phone: null,
// turystack:end
// turystack:if invite_to_phone && !invite_to_email
        phone: '+5511998877660',
// turystack:end
        revoked_at: null,
        role_id: role.role_id,
        status: 'pending',
        user_id: null,
// turystack:if workspaces
        workspace_id: null,
// turystack:end
      })
      const record = database.get(RecordAuditEventUseCase)

      await record.execute(delivery, SYSTEM)
      await database.repository('iam_role').updateById(
        role.role_id,
        {
          name: 'Customer care',
        },
        SYSTEM,
      )
      await record.execute(delivery, SYSTEM)

      const [row] = await database.repository('audit_event').findMany(SYSTEM)

      expect(row).toMatchObject({
        action: 'member_invited',
        subject: {
// turystack:if invite_to_email
          email: 'bia@acme.test',
// turystack:end
// turystack:if invite_to_phone && invite_to_email
          phone: null,
// turystack:end
// turystack:if invite_to_phone && !invite_to_email
          phone: '+5511998877660',
// turystack:end
          role_name: 'Support',
        },
      })
    },
  )

  databaseTest(
    'records where a sign-in came from, read off the session it opened',
    async ({ database }) => {
      const ana = await personIn(database, 'Ana Ribeiro')
      const session = await sessionIn(database, ana.user_id)

      await database.get(RecordAuditEventUseCase).execute(
        deliveryOf(SessionCreated, {
          ...session,
          identifier: session.session_id,
        }),
        SYSTEM,
      )

      const [row] = await database.repository('audit_event').findMany(SYSTEM)

      expect(row).toMatchObject({
        action: 'session_created',
        actor_kind: 'operator',
        actor_user_id: ana.user_id,
        ip_address: '189.40.12.77',
        session_id: session.session_id,
        user_agent: 'Mozilla/5.0',
      })
    },
  )

  databaseTest(
    'records nothing of a person who is gone, and does not ask for the fact again',
    async ({ database }) => {
      const role = await roleIn(database, 'Support')

      await database.get(RecordAuditEventUseCase).execute(
        deliveryOf(
          RoleDeleted,
          {
            description: null,
            identifier: role.role_id,
            key: role.key,
// turystack:if company
            kind: 'environment',
// turystack:else
            audience: 'platform',
// turystack:end
            name: 'Support',
// turystack:if company
            organization_id: null,
// turystack:end
            role_id: role.role_id,
          },
          {
            ...SYSTEM_ACTOR,
            actor_kind: 'operator',
            actor_user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
            client: 'backoffice',
          },
        ),
        SYSTEM,
      )

      expect(
        await database.repository('audit_event').findMany(SYSTEM),
      ).toEqual([])
    },
  )

  databaseTest(
    'records nothing for a fact outside the catalogue',
    async ({ database }) => {
      await database.get(RecordAuditEventUseCase).execute(
        deliveryOf(OtpConsumed, {
          attempts: 0,
          channel: OTP_CHANNELS[0],
          consumed_at: AT,
          created_at: AT,
          expires_at: AT,
          identifier: 'otp_00UTbTz3Q02vbMIZo4Vbukdd',
          otp_id: 'otp_00UTbTz3Q02vbMIZo4Vbukdd',
          purpose: OTP_PURPOSES[0],
          target: 'ana@acme.test',
          user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
        }),
        SYSTEM,
      )

      expect(
        await database.repository('audit_event').findMany(SYSTEM),
      ).toEqual([])
    },
  )
})
