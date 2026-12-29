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

import { FOUNDER_ROLE_KEY, mockRole } from '@/entities/role/index.js'
import { GetShippedRoleUseCase } from '@/use-cases/role/get-shipped-role/index.js'

const SYSTEM = {
  reader: systemReader(),
}


describe('GetShippedRoleUseCase', () => {
  it('reads the role the product ships under the key, never an organization’s own', async () => {
    const owner = mockRole()
    const roleRepository = fakeRepository<'iam_role'>({
      findFirstOrThrow: owner,
    })

    await expect(
      new GetShippedRoleUseCase(roleRepository).execute({
        key: 'owner',
      }, SYSTEM),
    ).resolves.toBe(owner)

    const [query] =
      vi.mocked(roleRepository.findFirstOrThrow).mock.calls[0] ?? []

    expect(readQuery(query).where).toEqual({
      and: [
        {
          eq: [
            'key',
            'owner',
          ],
        },
        {
          isNull: 'organization_id',
        },
      ],
    })
  })

  it('answers a missing founder role as a server failure', async () => {
    const roleRepository = fakeRepository<'iam_role'>({
      findFirstOrThrow: vi.fn(async (_query: unknown, refusal: () => Error) => {
        throw refusal()
      }),
    })
    const getShippedRole = new GetShippedRoleUseCase(roleRepository)

    await expect(
      getShippedRole.execute({
        key: FOUNDER_ROLE_KEY,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.roleNotFound)
    await expect(
      getShippedRole.execute({
        key: FOUNDER_ROLE_KEY,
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

  async function organization(slug: string) {
    return database.repository('iam_organization').insert({
      kind: 'customer',
      name: `Acme ${slug}`,
      slug,
    }, SYSTEM)
  }

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    getShippedRole = database.get(GetShippedRoleUseCase)
  })

  databaseTest('reads the shipped role of the key, never an organization’s own role of the same key', async () => {
    const acme = await organization('acme')

    await database.repository('iam_role').insert({
      description: null,
      key: 'auditor',
      kind: 'organization',
      name: 'Auditor',
      organization_id: acme.organization_id,
    }, SYSTEM)

    expect(
      await getShippedRole.execute({
        key: 'member',
      }, SYSTEM),
    ).toMatchObject({
      key: 'member',
      organization_id: null,
    })
    await expect(
      getShippedRole.execute({
        key: 'auditor',
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.roleNotFound)
  })
})
