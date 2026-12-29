import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { describe, expect, it, vi } from 'vitest'
import { ContextModule } from '@turystack/nestjs-context'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { iamTables } from '@/database.tables.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { SeedIam } from '@/support/iam.seed.js'

import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'

import { PERMISSION } from '@/entities/permission/index.js'
import { GetRoleKeysUseCase } from '@/use-cases/role/get-role-keys/index.js'

const SYSTEM = {
  reader: systemReader(),
}


const ROLE_ID: PrefixedId<'rol'> = 'rol_00UTbRnXx02ycDK28bqmNXVI'

describe('GetRoleKeysUseCase', () => {
  it('answers every key the role grants, sorted', async () => {
    const rolePermissionRepository = fakeRepository<'iam_role_permission'>({
      findMany: [
        {
          permission: {
            key: PERMISSION.backoffice.user.read,
          },
        },
        {
          permission: {
            key: PERMISSION.backoffice.organization.read,
          },
        },
      ] as never,
    })

    await expect(
      new GetRoleKeysUseCase(rolePermissionRepository).execute({
        role_id: ROLE_ID,
      }, SYSTEM),
    ).resolves.toEqual([
      PERMISSION.backoffice.organization.read,
      PERMISSION.backoffice.user.read,
    ])

    const [query] =
      vi.mocked(rolePermissionRepository.findMany).mock.calls[0] ?? []

    expect(readQuery(query).where).toEqual({
      eq: [
        'role_id',
        ROLE_ID,
      ],
    })
  })

  it('answers none for a role that grants nothing', async () => {
    const rolePermissionRepository = fakeRepository<'iam_role_permission'>({
      findMany: [],
    })

    await expect(
      new GetRoleKeysUseCase(rolePermissionRepository).execute({
        role_id: ROLE_ID,
      }, SYSTEM),
    ).resolves.toEqual([])
  })
})

describe('GetRoleKeysUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      GetRoleKeysUseCase,
      SeedIam,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let getRoleKeys: GetRoleKeysUseCase

  async function shippedRole(key: string) {
    const role = await database.repository('iam_role').findFirstOrThrow(
      { ...SYSTEM,
        where: (fields, { and, eq, isNull }) =>
          and(eq(fields.key, key), isNull(fields.organization_id)),
      },
      () => new Error(`no shipped role ${key}`),
    )

    return role.role_id
  }

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    getRoleKeys = database.get(GetRoleKeysUseCase)
  })

  databaseTest('reads the keys the role’s grants name, sorted, and none for a role with no grant', async () => {
    const keys = await getRoleKeys.execute({
      role_id: await shippedRole('owner'),
    }, SYSTEM)

    expect(keys.length).toBeGreaterThan(0)
    expect(keys).toEqual([
      ...keys,
    ].sort())
    expect(
      await getRoleKeys.execute({
        role_id: 'rol_00UTbRnXx02ycDK28bqmNXYt',
      }, SYSTEM),
    ).toEqual([])
  })
})
