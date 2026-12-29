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
import { DeleteUserRolesUseCase } from '@/use-cases/user-role/delete-user-roles/index.js'

const databaseTest = withDatabase({
  imports: [
    PublisherTestingModule.register({
      project: 'iam',
    }),
    ContextModule.register(),
  ],
  providers: [
    DeleteUserRolesUseCase,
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

describe('DeleteUserRolesUseCase, on the database', () => {
  databaseTest('takes the roles of the person, the last operator refused', async ({ database }) => {
    const ana = await personIn(database, 'ana@acme.test')
    const bia = await personIn(database, 'bia@acme.test')
    const leave = database.get(DeleteUserRolesUseCase)

    await holding(database, ana.user_id, 'operator')
    await holding(database, ana.user_id, 'customer')

    const stays = await holding(database, bia.user_id, 'operator')

    await expect(
      leave.execute({
        user_id: ana.user_id,
      }, SYSTEM),
    ).resolves.toHaveLength(2)
    await expect(
      leave.execute({
        user_id: bia.user_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.lastOperator)

    const live = await database.repository('iam_user_role').findMany(SYSTEM)

    expect(live.map((userRole) => userRole.user_role_id)).toEqual([
      stays.user_role_id,
    ])
  })

  databaseTest('lets only one of two operators leaving at once go through', {
    meta: {
      committed: true,
    },
  }, async ({ database }) => {
    const ana = await personIn(database, 'ana@acme.test')
    const bia = await personIn(database, 'bia@acme.test')
    const leave = database.get(DeleteUserRolesUseCase)

    await holding(database, ana.user_id, 'operator')
    await holding(database, bia.user_id, 'operator')

    const outcomes = await Promise.allSettled(
      [
        ana,
        bia,
      ].map((person) =>
        leave.execute({
          user_id: person.user_id,
        }, SYSTEM),
      ),
    )

    expect(outcomes.map((outcome) => outcome.status).toSorted()).toEqual([
      'fulfilled',
      'rejected',
    ])
    await expect(
      database.repository('iam_user_role').findMany(SYSTEM),
    ).resolves.toHaveLength(1)
  })
})
