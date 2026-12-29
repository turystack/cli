// turystack:file-if company
import { ContextModule, systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { trackEntity } from '@turystack/entity'
import { fakeRepository } from '@turystack/nestjs-database/testing'
import type { PublisherService } from '@turystack/nestjs-events/publisher'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { iamTables } from '@/database.tables.js'
import {
  mockOrganization,
  type Organization,
  OrganizationReinstated,
} from '@/entities/organization/index.js'
import { iamExceptions } from '@/support/iam.exceptions.js'
import { ReinstateOrganizationUseCase } from '@/use-cases/organization/reinstate-organization/index.js'

const SYSTEM = {
  reader: systemReader(),
}

const ORGANIZATION_ID: PrefixedId<'org'> = 'org_00UTbS6uO030GzsnP45TGzmy'

const publisherService = {
  publish: vi.fn(),
} as unknown as PublisherService

function reinstateOrganization(organization: Organization) {
  const organizationRepository = fakeRepository<'iam_organization'>({
    findByIdOrThrow: trackEntity(organization),
    update: vi.fn(async (saved: Organization) => saved),
  })

  return {
    organizationRepository,
    reinstateOrganization: new ReinstateOrganizationUseCase(
      organizationRepository,
      publisherService,
    ),
  }
}

describe('ReinstateOrganizationUseCase', () => {
  beforeEach(() => {
    vi.mocked(publisherService.publish).mockClear()
  })

  it('writes the status on the locked row and announces it, one fact per write', async () => {
    const { organizationRepository, reinstateOrganization: reinstate } =
      reinstateOrganization(
        mockOrganization({
          status: 'suspended',
        }),
      )

    const answered = await reinstate.execute({
      organization_id: ORGANIZATION_ID,
    }, SYSTEM)
    const [id, notFound, options] =
      vi.mocked(organizationRepository.findByIdOrThrow).mock.calls[0] ?? []

    expect(answered.status).toBe('active')
    expect(options?.lock).toBe('update')
    expect(id).toBe(ORGANIZATION_ID)
    expect((notFound as () => Error)()).toBeInstanceOf(
      iamExceptions.organizationNotFound,
    )
    expect(publisherService.publish).toHaveBeenCalledWith(
      OrganizationReinstated,
      expect.objectContaining({
        identifier: 'org_00UTbS6uO030GzsnP45TGzmy#2026-08-12T10:00:00.000Z',
        status: 'active',
      }),
    )
  })

  it('refuses one already there, and writes and announces nothing', async () => {
    const { organizationRepository, reinstateOrganization: reinstate } =
      reinstateOrganization(
        mockOrganization({
          status: 'active',
        }),
      )

    await expect(
      reinstate.execute({
        organization_id: ORGANIZATION_ID,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.organizationNotSuspended)
    expect(organizationRepository.update).not.toHaveBeenCalled()
    expect(publisherService.publish).not.toHaveBeenCalled()
  })
})

describe('ReinstateOrganizationUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      ReinstateOrganizationUseCase,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    tables: iamTables,
  })

  let database: DatabaseCase

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
  })

  databaseTest('keeps the new status on the row', async () => {
    const acme = await database.repository('iam_organization').insert({
      kind: 'customer',
      name: 'Acme',
      slug: 'acme',
      status: 'suspended',
    }, SYSTEM)

    await database.get(ReinstateOrganizationUseCase).execute({
      organization_id: acme.organization_id,
    }, SYSTEM)

    const stored = await database
      .repository('iam_organization')
      .findById(acme.organization_id, SYSTEM)

    expect(stored?.status).toBe('active')
  })
})
