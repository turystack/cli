// turystack:file-if company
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
import { ListUserDeletionBlockingUseCase } from '@/use-cases/membership/list-user-deletion-blocking/index.js'

const databaseTest = withDatabase({
  imports: [
    PublisherTestingModule.register({
      project: 'iam',
    }),
    ContextModule.register(),
  ],
  providers: [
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

describe('ListUserDeletionBlockingUseCase, on the database', () => {
  databaseTest('counts the live organizations left with nobody to run them, by the role that runs each', async ({ database }) => {
    const ana = await personIn(database, 'ana@acme.test')
    const bia = await personIn(database, 'bia@acme.test')
    const alone = await organizationIn(database, 'alone')
    const alsoAlone = await organizationIn(database, 'also-alone')
    const shared = await organizationIn(database, 'shared')
    const removed = await organizationIn(database, 'removed')
    const platform = await organizationIn(database, 'operations', 'platform')

    for (const organization of [
      alone,
      alsoAlone,
      shared,
      removed,
    ]) {
      await memberIn(database, ana.user_id, organization.organization_id, 'owner')
    }

    await memberIn(database, ana.user_id, platform.organization_id, 'operator')
    await memberIn(database, bia.user_id, shared.organization_id, 'owner')
    await memberIn(database, bia.user_id, alone.organization_id, 'member')
    await database
      .repository('iam_organization')
      .softDeleteById(removed.organization_id, SYSTEM)

    const blocking = database.get(ListUserDeletionBlockingUseCase)

    await expect(
      blocking.execute({
        user_id: ana.user_id,
      }, SYSTEM),
    ).resolves.toEqual([
      {
        code: iamExceptions.lastOwner.code,
        count: 2,
      },
      {
        code: iamExceptions.lastOperator.code,
        count: 1,
      },
    ])
    await expect(
      blocking.execute({
        user_id: bia.user_id,
      }, SYSTEM),
    ).resolves.toEqual([])
  })
})
