import type { PrefixedId } from '@turystack/fields'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
// turystack:if company
import { assert, describe, expect } from 'vitest'
// turystack:else
import { describe, expect } from 'vitest'
// turystack:end

import { ContextModule, systemReader } from '@turystack/nestjs-context'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'

import { iamExceptions } from '@/support/iam.exceptions.js'
import { SeedIam } from '@/support/iam.seed.js'

import { iamTables } from '@/database.tables.js'
import { mockUserContacts } from '@/entities/user/index.js'
import { GetUserImpactUseCase } from '@/use-cases/user/get-user-impact/index.js'

const databaseTest = withDatabase({
  imports: [
    PublisherTestingModule.register({
      project: 'iam',
    }),
    ContextModule.register(),
  ],
  providers: [
    GetUserImpactUseCase,
    SeedIam,
  ],
  relationsResolver: databaseRelations,
  schemaResolver: databaseSchema,
  seed: (database) => database.get(SeedIam).execute(),
  tables: iamTables,
})

const SYSTEM = {
  reader: systemReader(),
}

function personIn(database: DatabaseCase, email: string) {
  return database.repository('iam_user').insert({
    ...mockUserContacts(email),
    name: email,
  }, SYSTEM)
}

// turystack:if company
function organizationIn(
  database: DatabaseCase,
  slug: string,
  kind: 'customer' | 'platform' = 'customer',
) {
  return database.repository('iam_organization').insert({
    kind,
    name: slug,
    slug,
    status: 'active',
// turystack:if workspaces
    workspace_mode: 'single',
// turystack:end
  }, SYSTEM)
}

async function memberIn(
  database: DatabaseCase,
  userId: PrefixedId<'usr'>,
  organizationId: PrefixedId<'org'>,
  key: string,
) {
  const role = await database.repository('iam_role').findFirst({
    ...SYSTEM,
    where: (fields, { and, eq, isNull }) =>
      and(eq(fields.key, key), isNull(fields.organization_id)),
  })

  assert(role, `no shipped role ${key}`)

  return database.repository('iam_membership').insert({
    organization_id: organizationId,
    role_id: role.role_id,
    status: 'active',
    user_id: userId,
// turystack:if workspaces
    workspace_id: null,
// turystack:end
  }, SYSTEM)
}
// turystack:end

function sessionIn(
  database: DatabaseCase,
  userId: PrefixedId<'usr'>,
  overrides: {
    device?: string
    expires_at?: Date
    last_used_at?: Date
  } = {},
) {
  return database.repository('iam_session').insert({
    client: 'backoffice',
    device: overrides.device ?? 'Chrome',
    expires_at: overrides.expires_at ?? new Date('2100-01-01T00:00:00.000Z'),
    last_used_at: overrides.last_used_at ?? new Date('2026-09-01T00:00:00.000Z'),
    method: '__SESSION_METHOD__',
    refresh_token_hash: `hash-${Math.random()}`,
    status: 'active',
    user_id: userId,
  }, SYSTEM)
}

describe('GetUserImpactUseCase, on the database', () => {
  databaseTest('answers what holds the account and what deleting it reaches, the last session used first', async ({ database }) => {
    const ana = await personIn(database, 'ana@acme.test')
    const bia = await personIn(database, 'bia@acme.test')
// turystack:if company
    const acme = await organizationIn(database, 'acme')
    const removed = await organizationIn(database, 'removed')

    await memberIn(database, ana.user_id, acme.organization_id, 'member')
    await memberIn(database, ana.user_id, removed.organization_id, 'member')
    await database
      .repository('iam_organization')
      .softDeleteById(removed.organization_id, SYSTEM)
// turystack:end
    const older = await sessionIn(database, ana.user_id, {
      device: 'Safari',
    })
    const newer = await sessionIn(database, ana.user_id, {
      last_used_at: new Date('2026-09-05T00:00:00.000Z'),
    })

    await sessionIn(database, ana.user_id, {
      expires_at: new Date('2020-01-01T00:00:00.000Z'),
    })
    await sessionIn(database, bia.user_id)

    const blocking = [
      {
        code: iamExceptions.lastOperator.code,
        count: 1,
      },
    ]

    await expect(
      database.get(GetUserImpactUseCase).execute(
        {
          action: 'delete_account',
          blocking,
          user_id: ana.user_id,
        },
        {
          reader: {
            kind: 'person',
            user_id: ana.user_id,
          },
        },
      ),
    ).resolves.toEqual({
      action: 'delete_account',
      blocking,
      impacted: [
        {
          count: 2,
          kind: 'session',
          sample: [
            {
              id: newer.session_id,
              label: 'Chrome',
            },
            {
              id: older.session_id,
              label: 'Safari',
            },
          ],
        },
// turystack:if company
        {
          count: 1,
          kind: 'organization',
          sample: [
            {
              id: acme.organization_id,
              label: 'acme',
            },
          ],
        },
// turystack:end
      ],
      notice: null,
      reversible: false,
    })
  })

  databaseTest('answers not found once the account is deleted', async ({ database }) => {
    const ana = await personIn(database, 'ana@acme.test')

    await database.repository('iam_user').softDeleteById(ana.user_id, SYSTEM)

    await expect(
      database.get(GetUserImpactUseCase).execute(
        {
          action: 'delete_account',
          blocking: [],
          user_id: ana.user_id,
        },
        SYSTEM,
      ),
    ).rejects.toThrow(iamExceptions.userNotFound)
  })
})
