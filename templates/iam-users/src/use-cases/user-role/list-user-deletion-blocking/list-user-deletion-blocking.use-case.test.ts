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
import { ListUserDeletionBlockingUseCase } from '@/use-cases/user-role/list-user-deletion-blocking/index.js'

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

describe('ListUserDeletionBlockingUseCase, on the database', () => {
  databaseTest('holds the last operator of the team, and never a customer nor one of two operators', async ({ database }) => {
    const ana = await personIn(database, 'ana@acme.test')
    const bia = await personIn(database, 'bia@acme.test')
    const caio = await personIn(database, 'caio@acme.test')
    const blocking = database.get(ListUserDeletionBlockingUseCase)

    await holding(database, ana.user_id, 'operator')
    await holding(database, caio.user_id, 'customer')

    await expect(
      blocking.execute({
        user_id: ana.user_id,
      }, SYSTEM),
    ).resolves.toEqual([
      {
        code: iamExceptions.lastOperator.code,
        count: 1,
      },
    ])
    await expect(
      blocking.execute({
        user_id: caio.user_id,
      }, SYSTEM),
    ).resolves.toEqual([])

    await holding(database, bia.user_id, 'operator')

    await expect(
      blocking.execute({
        user_id: ana.user_id,
      }, SYSTEM),
    ).resolves.toEqual([])
  })
})
