import { describe, expect, it, vi } from 'vitest'

import { ContextModule, systemReader } from '@turystack/nestjs-context'
import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'

import { SeedIam } from '@/support/iam.seed.js'

import { iamTables } from '@/database.tables.js'
import type { Role } from '@/entities/role/index.js'
import { mockUserRole } from '@/entities/user-role/index.js'
import { FindUserRoleUseCase } from '@/use-cases/user-role/find-user-role/index.js'
import { mockUserContacts } from '@/entities/user/index.js'

const SYSTEM = {
  reader: systemReader(),
}

describe('FindUserRoleUseCase', () => {
  it('reads what the person holds on that side of the product', async () => {
    const held = mockUserRole()
    const userRoleRepository = fakeRepository<'iam_user_role'>({
      findFirst: held,
    })
    const findUserRole = new FindUserRoleUseCase(userRoleRepository)

    await expect(
      findUserRole.execute(
        {
          audience: 'platform',
          user_id: held.user_id,
        },
        SYSTEM,
      ),
    ).resolves.toEqual(held)
    expect(
      readQuery(vi.mocked(userRoleRepository.findFirst).mock.calls[0]?.[0])
        .where,
    ).toEqual({
      and: [
        {
          eq: [
            'user_id',
            held.user_id,
          ],
        },
        {
          eq: [
            'audience',
            'platform',
          ],
        },
      ],
    })
  })
})

describe('FindUserRoleUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      FindUserRoleUseCase,
      SeedIam,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let findUserRole: FindUserRoleUseCase

  async function shippedRole(key: string) {
    return database.repository('iam_role').findFirstOrThrow(
      {
        ...SYSTEM,
        where: (fields, { eq }) => eq(fields.key, key),
      },
      () => new Error(`no shipped role ${key}`),
    )
  }

  async function person(email: string) {
    return database.repository('iam_user').insert(
      {
        ...mockUserContacts(email),
        name: email.split('@')[0] ?? email,
      },
      SYSTEM,
    )
  }

  async function holding(role: Pick<Role, 'audience' | 'role_id'>, email: string) {
    const user = await person(email)

    return database.repository('iam_user_role').insert(
      {
        audience: role.audience,
        role_id: role.role_id,
        user_id: user.user_id,
      },
      SYSTEM,
    )
  }

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    findUserRole = database.get(FindUserRoleUseCase)
  })

  databaseTest('finds the role on that side only, and none once removed', async () => {
    const held = await holding(await shippedRole('operator'), 'ana@acme.test')
    const find = (audience: Role['audience']) =>
      findUserRole.execute(
        {
          audience,
          user_id: held.user_id,
        },
        SYSTEM,
      )

    expect(await find('platform')).toMatchObject({
      user_role_id: held.user_role_id,
    })
    expect(await find('customer')).toBeUndefined()

    await database
      .repository('iam_user_role')
      .softDeleteById(held.user_role_id, SYSTEM)

    expect(await find('platform')).toBeUndefined()
  })
})
