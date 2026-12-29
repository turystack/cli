import type { PrefixedId } from '@turystack/fields'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { assert, describe, expect } from 'vitest'

import { ContextModule, systemReader } from '@turystack/nestjs-context'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'

import { iamExceptions } from '@/support/iam.exceptions.js'
import { SeedIam } from '@/support/iam.seed.js'

import { iamTables } from '@/database.tables.js'
import { mockUserContacts } from '@/entities/user/index.js'
import { GetUserImpactOrchestrator } from '@/orchestrators/user/get-user-impact/index.js'
// turystack:if company
import { ListUserDeletionBlockingUseCase } from '@/use-cases/membership/list-user-deletion-blocking/index.js'
// turystack:end
import { GetUserImpactUseCase } from '@/use-cases/user/get-user-impact/index.js'
// turystack:if !company
import { ListUserDeletionBlockingUseCase } from '@/use-cases/user-role/list-user-deletion-blocking/index.js'
// turystack:end

const databaseTest = withDatabase({
  imports: [
    PublisherTestingModule.register({
      project: 'iam',
    }),
    ContextModule.register(),
  ],
  providers: [
    GetUserImpactOrchestrator,
    GetUserImpactUseCase,
    ListUserDeletionBlockingUseCase,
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

// turystack:if !company
async function holding(
  database: DatabaseCase,
  userId: PrefixedId<'usr'>,
  key: 'customer' | 'operator',
) {
  const role = await database.repository('iam_role').findFirst({
    ...SYSTEM,
    where: (fields, { eq }) => eq(fields.key, key),
  })

  assert(role, `no shipped role ${key}`)

  return database.repository('iam_user_role').insert({
    audience: role.audience,
    role_id: role.role_id,
    user_id: userId,
  }, SYSTEM)
}
// turystack:end

describe('GetUserImpactOrchestrator, on the database', () => {
  databaseTest('counts who else holds the place, which the person themselves cannot read', async ({ database }) => {
    const ana = await personIn(database, 'ana@acme.test')
    const bia = await personIn(database, 'bia@acme.test')
// turystack:if company
    const acme = await organizationIn(database, 'acme')

    await memberIn(database, ana.user_id, acme.organization_id, 'owner')
// turystack:else
    await holding(database, ana.user_id, 'operator')
// turystack:end

    const read = () =>
      database.get(GetUserImpactOrchestrator).execute(
        {
          action: 'delete_account',
          user_id: ana.user_id,
        },
        {
          reader: {
            kind: 'person',
            user_id: ana.user_id,
          },
        },
      )

    await expect(read()).resolves.toMatchObject({
      blocking: [
        {
// turystack:if company
          code: iamExceptions.lastOwner.code,
// turystack:else
          code: iamExceptions.lastOperator.code,
// turystack:end
          count: 1,
        },
      ],
      reversible: false,
    })

// turystack:if company
    await memberIn(database, bia.user_id, acme.organization_id, 'owner')
// turystack:else
    await holding(database, bia.user_id, 'operator')
// turystack:end

    await expect(read()).resolves.toMatchObject({
      blocking: [],
    })
  })
})
