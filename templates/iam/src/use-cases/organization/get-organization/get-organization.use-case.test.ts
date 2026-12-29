// turystack:file-if company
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

import { iamExceptions } from '@/support/iam.exceptions.js'

import { mockOrganization } from '@/entities/organization/index.js'
import { GetOrganizationUseCase } from '@/use-cases/organization/get-organization/index.js'

const SYSTEM = {
  reader: systemReader(),
}


const ORGANIZATION_ID: PrefixedId<'org'> = 'org_00UTbS6uO030GzsnP45TGzmy'

function getOrganization() {
  const organizationRepository = fakeRepository<'iam_organization'>({
    findByIdOrThrow: mockOrganization(),
    findFirstOrThrow: mockOrganization(),
  })

  return {
    getOrganization: new GetOrganizationUseCase(organizationRepository),
    organizationRepository,
  }
}

describe('GetOrganizationUseCase', () => {
  it('reads the organization the session acts for', async () => {
    const { getOrganization: get, organizationRepository } = getOrganization()

    const organization = await get.execute({
      organization_id: ORGANIZATION_ID,
    }, SYSTEM)

    expect(organization).toEqual(mockOrganization())
    expect(
      vi.mocked(organizationRepository.findByIdOrThrow).mock.calls[0]?.[0],
    ).toBe(ORGANIZATION_ID)
  })

  it('reads any organization for a caller outside every session scope', async () => {
    const { getOrganization: get } = getOrganization()

    await expect(
      get.execute({
        organization_id: ORGANIZATION_ID,
      }, SYSTEM),
    ).resolves.toEqual(mockOrganization())
  })

  it('answers not found, with the id asked, when no row has it', async () => {
    const { getOrganization: get, organizationRepository } = getOrganization()

    await get.execute({
      organization_id: ORGANIZATION_ID,
    }, SYSTEM)

    const notFound = vi.mocked(organizationRepository.findByIdOrThrow).mock
      .calls[0]?.[1] as () => Error

    expect(notFound()).toBeInstanceOf(iamExceptions.organizationNotFound)
  })

  it('reads an organization by its slug, and answers not found with the slug asked', async () => {
    const { getOrganization: get, organizationRepository } = getOrganization()

    await expect(
      get.execute({
        slug: 'platform',
      }, SYSTEM),
    ).resolves.toEqual(mockOrganization())

    const [query, notFound] =
      vi.mocked(organizationRepository.findFirstOrThrow).mock.calls[0] ?? []

    expect(readQuery(query).where).toEqual({
      eq: [
        'slug',
        'platform',
      ],
    })
    expect((notFound as () => Error)()).toBeInstanceOf(
      iamExceptions.organizationNotFound,
    )
    expect(organizationRepository.findByIdOrThrow).not.toHaveBeenCalled()
  })
})

describe('GetOrganizationUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      GetOrganizationUseCase,
      SeedIam,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let getOrganization: GetOrganizationUseCase

  async function organization(slug: string) {
    return database.repository('iam_organization').insert({
      kind: 'customer',
      name: `Acme ${slug}`,
      slug,
    }, SYSTEM)
  }

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    getOrganization = database.get(GetOrganizationUseCase)
  })

  databaseTest('finds an organization by slug, and by id only from inside it', async () => {
    const acme = await organization('acme')
    const globex = await organization('globex')

    expect(
      await getOrganization.execute({
        slug: 'acme',
      }, SYSTEM),
    ).toMatchObject({
      organization_id: acme.organization_id,
    })
    expect(
      await getOrganization.execute({
        organization_id: acme.organization_id,
      }, {
        reader: {
          kind: 'team',
          organization_id: acme.organization_id,
        },
      }),
    ).toMatchObject({
      slug: 'acme',
    })
    await expect(
      getOrganization.execute({
        organization_id: acme.organization_id,
      }, {
        reader: {
          kind: 'team',
          organization_id: globex.organization_id,
        },
      }),
    ).rejects.toThrow(iamExceptions.organizationNotFound)
  })

  databaseTest('answers not found for a removed organization, by slug and by id', async () => {
    const acme = await organization('acme')

    await database.repository('iam_organization').softDeleteById(acme.organization_id, SYSTEM)

    await expect(
      getOrganization.execute({
        slug: 'acme',
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.organizationNotFound)
    await expect(
      getOrganization.execute({
        organization_id: acme.organization_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.organizationNotFound)
  })
})
