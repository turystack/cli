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

import { fakeRepository } from '@turystack/nestjs-database/testing'

import { iamExceptions } from '@/support/iam.exceptions.js'

import {
  mockOrganization,
  OrganizationDeleted,
} from '@/entities/organization/index.js'
import { DeleteOrganizationUseCase } from '@/use-cases/organization/delete-organization/index.js'
import type { PublisherService } from '@turystack/nestjs-events/publisher'

const SYSTEM = {
  reader: systemReader(),
}


const publisherService = {
  publish: vi.fn(),
} as unknown as PublisherService

const ORGANIZATION_ID: PrefixedId<'org'> = 'org_00UTbS6uO030GzsnP45TGzmy'

function discardOrganization() {
  const organizationRepository = fakeRepository<'iam_organization'>({
    findByIdOrThrow: mockOrganization(),
    softDeleteById: mockOrganization(),
  })

  return {
    discardOrganization: new DeleteOrganizationUseCase(organizationRepository, publisherService),
    organizationRepository,
  }
}

describe('DeleteOrganizationUseCase', () => {
  it('soft deletes the organization the session acts for and answers it as it was', async () => {
    const { discardOrganization: discard, organizationRepository } =
      discardOrganization()

    const organization = await discard.execute({
      organization_id: ORGANIZATION_ID,
    }, SYSTEM)

    expect(organization).toEqual(mockOrganization())
    expect(organizationRepository.softDeleteById).toHaveBeenCalledWith(
      ORGANIZATION_ID, SYSTEM,
    )
    expect(publisherService.publish).toHaveBeenCalledWith(
      OrganizationDeleted,
      expect.objectContaining({
        identifier: 'org_00UTbS6uO030GzsnP45TGzmy#2026-08-12T10:00:00.000Z',
      }),
    )
  })

  it('answers not found when no organization has the id', async () => {
    const { discardOrganization: discard, organizationRepository } =
      discardOrganization()

    await discard.execute({
      organization_id: ORGANIZATION_ID,
    }, SYSTEM)

    const notFound = vi.mocked(organizationRepository.findByIdOrThrow).mock
      .calls[0]?.[1] as () => Error

    expect(notFound()).toBeInstanceOf(iamExceptions.organizationNotFound)
  })

})

describe('DeleteOrganizationUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      DeleteOrganizationUseCase,
      SeedIam,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let deleteOrganization: DeleteOrganizationUseCase

  async function organization(slug: string) {
    return database.repository('iam_organization').insert({
      kind: 'customer',
      name: `Acme ${slug}`,
      slug,
    }, SYSTEM)
  }

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    deleteOrganization = database.get(DeleteOrganizationUseCase)
  })

  databaseTest('soft deletes the organization the session is in, which a live read no longer finds', async () => {
    const acme = await organization('acme')

    const organizationDeleted = await deleteOrganization.execute({
      organization_id: acme.organization_id,
    }, {
        reader: {
          kind: 'team',
          organization_id: acme.organization_id,
        },
      })

    expect(organizationDeleted.organization_id).toBe(acme.organization_id)
    expect(
      await database.repository('iam_organization').findById(acme.organization_id, SYSTEM),
    ).toBeUndefined()
    expect(
      await database.repository('iam_organization').findFirst({ ...SYSTEM,
        where: (fields, { eq }) => eq(fields.organization_id, acme.organization_id),
        withDeleted: true,
      }),
    ).toMatchObject({
      slug: 'acme',
    })
  })

  databaseTest('answers not found for an organization the session is not in, and keeps it', async () => {
    const acme = await organization('acme')
    const globex = await organization('globex')

    await expect(
      deleteOrganization.execute({
        organization_id: globex.organization_id,
      }, {
        reader: {
          kind: 'team',
          organization_id: acme.organization_id,
        },
      }),
    ).rejects.toThrow(iamExceptions.organizationNotFound)
    expect(
      await database.repository('iam_organization').findById(globex.organization_id, SYSTEM),
    ).toMatchObject({
      slug: 'globex',
    })
  })
})
