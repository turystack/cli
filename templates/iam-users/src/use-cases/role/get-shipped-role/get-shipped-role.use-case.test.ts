import { systemReader } from '@turystack/nestjs-context'
import { describe, expect, it, vi } from 'vitest'
import { ContextModule } from '@turystack/nestjs-context'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { iamTables } from '@/database.tables.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { SeedIam } from '@/support/iam.seed.js'

import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'

import { iamExceptions } from '@/support/iam.exceptions.js'

import { CUSTOMER_ROLE_KEY, mockRole, SHIPPED_ROLE_KEYS } from '@/entities/role/index.js'
import { GetShippedRoleUseCase } from '@/use-cases/role/get-shipped-role/index.js'

const SYSTEM = {
  reader: systemReader(),
}

describe('GetShippedRoleUseCase', () => {
  it('reads the role the product ships under the key', async () => {
    const operator = mockRole()
    const roleRepository = fakeRepository<'iam_role'>({
      findFirstOrThrow: operator,
    })

    await expect(
      new GetShippedRoleUseCase(roleRepository).execute({
        key: 'operator',
      }, SYSTEM),
    ).resolves.toBe(operator)

    const [query] =
      vi.mocked(roleRepository.findFirstOrThrow).mock.calls[0] ?? []

    expect(readQuery(query).where).toEqual({
      eq: [
        'key',
        'operator',
      ],
    })
  })

  it('answers a missing customer role as a server failure', async () => {
    const roleRepository = fakeRepository<'iam_role'>({
      findFirstOrThrow: vi.fn(async (_query: unknown, refusal: () => Error) => {
        throw refusal()
      }),
    })
    const getShippedRole = new GetShippedRoleUseCase(roleRepository)

    await expect(
      getShippedRole.execute({
        key: CUSTOMER_ROLE_KEY,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.roleNotFound)
    await expect(
      getShippedRole.execute({
        key: CUSTOMER_ROLE_KEY,
      }, SYSTEM),
    ).rejects.toMatchObject({
      code: 'iam.role_not_found',
      statusCode: 500,
    })
  })
})

describe('GetShippedRoleUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      GetShippedRoleUseCase,
      SeedIam,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let getShippedRole: GetShippedRoleUseCase

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    getShippedRole = database.get(GetShippedRoleUseCase)
  })

  databaseTest('reads each role the product ships, and none under another key', async () => {
    for (const key of SHIPPED_ROLE_KEYS) {
      expect(
        await getShippedRole.execute({
          key,
        }, SYSTEM),
      ).toMatchObject({
        key,
      })
    }

    await expect(
      getShippedRole.execute({
        key: 'auditor',
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.roleNotFound)
  })
})
