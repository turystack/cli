import { systemReader } from '@turystack/nestjs-context'
import { describe, expect, it, vi } from 'vitest'
import { ContextModule } from '@turystack/nestjs-context'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { iamTables } from '@/database.tables.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { SeedIam } from '@/support/iam.seed.js'
import { PERMISSION_KEYS } from '@/entities/permission/index.js'

import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'

import { mockPermission } from '@/entities/permission/index.js'
import { ListPermissionsByKeysUseCase } from '@/use-cases/permission/list-permissions-by-keys/index.js'

const SYSTEM = {
  reader: systemReader(),
}


describe('ListPermissionsByKeysUseCase', () => {
  it('reads the permissions of the keys asked', async () => {
    const permission = mockPermission()
    const permissionRepository = fakeRepository<'iam_permission'>({
      findMany: [
        permission,
      ],
    })

    await expect(
      new ListPermissionsByKeysUseCase(permissionRepository).execute({
        keys: [
// turystack:if workspaces
          'console:workspace.create',
// turystack:end
          'console:member.read',
        ],
      }, SYSTEM),
    ).resolves.toEqual([
      permission,
    ])

    const [query] = vi.mocked(permissionRepository.findMany).mock.calls[0] ?? []

    expect(readQuery(query).where).toEqual({
      inArray: [
        'key',
        [
// turystack:if workspaces
          'console:workspace.create',
// turystack:end
          'console:member.read',
        ],
      ],
    })
  })

  it('reads nothing for no keys', async () => {
    const permissionRepository = fakeRepository<'iam_permission'>({
      findMany: [],
    })

    await expect(
      new ListPermissionsByKeysUseCase(permissionRepository).execute({
        keys: [],
      }, SYSTEM),
    ).resolves.toEqual([])
    expect(permissionRepository.findMany).not.toHaveBeenCalled()
  })
})

describe('ListPermissionsByKeysUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      ListPermissionsByKeysUseCase,
      SeedIam,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let listPermissionsByKeys: ListPermissionsByKeysUseCase

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    listPermissionsByKeys = database.get(ListPermissionsByKeysUseCase)
  })

  databaseTest('reads the seeded permissions of the keys asked, and nothing for a key never stored', async () => {
    const [first, second] = PERMISSION_KEYS

    const permissions = await listPermissionsByKeys.execute({
      keys: [
        first ?? '',
        second ?? '',
        'console:nothing.stored',
      ],
    }, SYSTEM)

    expect(permissions.map((permission) => permission.key).sort()).toEqual(
      [
        first,
        second,
      ].sort(),
    )
  })
})
