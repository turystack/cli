// turystack:file-if company
import { systemReader } from '@turystack/nestjs-context'
import { describe, expect, it, vi } from 'vitest'
import { fixedClock } from '@turystack/nestjs-context/testing'
import { RecordNotCreatedError } from '@turystack/nestjs-database'
import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'
import { iamExceptions } from '@/support/iam.exceptions.js'
import {
  mockOrganization,
  ORGANIZATION_FOUNDING_ATTEMPTS,
  Organization,
  OrganizationCreated,
} from '@/entities/organization/index.js'
import { CreateOrganizationUseCase } from '@/use-cases/organization/create-organization/index.js'
import { ContextModule } from '@turystack/nestjs-context'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { iamTables } from '@/database.tables.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import type { PublisherService } from '@turystack/nestjs-events/publisher'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'

const SYSTEM = {
  reader: systemReader(),
}


const publisherService = {
  publish: vi.fn(),
} as unknown as PublisherService

const NOW = new Date('2026-09-07T09:41:00.000Z')

function createOrganization(
  methods: { findMany?: unknown; upsert?: unknown } = {},
) {
  const organizationRepository = fakeRepository<'iam_organization'>({
    findMany: [],
    upsert: mockOrganization(),
    ...methods,
  })

  return {
    createOrganization: new CreateOrganizationUseCase(
      organizationRepository,
      fixedClock(NOW),
      publisherService,
    ),
    organizationRepository,
  }
}

function slugsWritten(upsert: unknown) {
  return vi
    .mocked(
      upsert as (argument: {
        data: {
          slug: string
        }
      }) => unknown,
    )
    .mock.calls.map(([argument]) => argument.data.slug)
}

describe('CreateOrganizationUseCase', () => {
// turystack:if workspaces
  it('founds an active single-workspace customer organization on the slug the caller reserved, without reading', async () => {
    const { createOrganization: create, organizationRepository } =
      createOrganization()

    const organization = await create.execute({
      name: 'Acme Viagens',
      slug: 'acme-test-7',
    }, SYSTEM)

    const [argument] =
      vi.mocked(organizationRepository.upsert).mock.calls[0] ?? []

    expect(organization).toEqual(mockOrganization())
    expect(organizationRepository.findMany).not.toHaveBeenCalled()
    expect(argument).toMatchObject({
      data: {
        kind: 'customer',
        name: 'Acme Viagens',
        slug: 'acme-test-7',
        status: 'active',
        workspace_mode: 'single',
      },
      target: [
        'slug',
      ],
    })
    expect(readQuery(argument).where).toEqual({
      never: true,
    })
    expect(publisherService.publish).toHaveBeenCalledWith(
      OrganizationCreated,
      expect.objectContaining({
        organization_id: 'org_00UTbS6uO030GzsnP45TGzmy',
      }),
    )
  })
// turystack:else
  it('founds an active customer organization on the slug the caller reserved, without reading', async () => {
    const { createOrganization: create, organizationRepository } =
      createOrganization()

    const organization = await create.execute({
      name: 'Acme Viagens',
      slug: 'acme-test-7',
    }, SYSTEM)

    const [argument] =
      vi.mocked(organizationRepository.upsert).mock.calls[0] ?? []

    expect(organization).toEqual(mockOrganization())
    expect(organizationRepository.findMany).not.toHaveBeenCalled()
    expect(argument).toMatchObject({
      data: {
        kind: 'customer',
        name: 'Acme Viagens',
        slug: 'acme-test-7',
        status: 'active',
      },
      target: [
        'slug',
      ],
    })
    expect(readQuery(argument).where).toEqual({
      never: true,
    })
    expect(publisherService.publish).toHaveBeenCalledWith(
      OrganizationCreated,
      expect.objectContaining({
        organization_id: 'org_00UTbS6uO030GzsnP45TGzmy',
      }),
    )
  })
// turystack:end

  it('takes the first numbered slug of the name nobody holds, deleted ones counted, in one read', async () => {
    const findMany = vi.fn().mockResolvedValue([
      {
        slug: 'acme-viagens-1',
      },
      {
        slug: 'acme-viagens',
      },
      {
        slug: 'acme-viagens-3',
      },
    ])
    const { createOrganization: create, organizationRepository } =
      createOrganization({
        findMany,
      })

    await create.execute({
      name: 'Acme Viagens',
    }, SYSTEM)

    expect(slugsWritten(organizationRepository.upsert)).toEqual([
      'acme-viagens-2',
    ])
    expect(findMany).toHaveBeenCalledTimes(1)
    expect(readQuery(findMany.mock.calls[0]?.[0])).toMatchObject({
      where: {
        inArray: [
          'slug',
          Organization.slugCandidates('Acme Viagens'),
        ],
      },
      withDeleted: true,
    })
  })

  it('makes the slug unique with the clock once every numbered one is taken', async () => {
    const { createOrganization: create, organizationRepository } =
      createOrganization({
        findMany: Organization.slugCandidates('Acme Viagens').map((slug) => ({
          slug,
        })),
      })

    await create.execute({
      name: 'Acme Viagens',
    }, SYSTEM)

    expect(organizationRepository.findMany).toHaveBeenCalledTimes(1)
    expect(slugsWritten(organizationRepository.upsert)).toEqual([
      `acme-viagens-${NOW.getTime()}`,
    ])
  })

  it('answers slug_taken when the unique index refuses the reserved slug, and does not try another', async () => {
    const { createOrganization: create, organizationRepository } =
      createOrganization({
        upsert: vi
          .fn()
          .mockRejectedValue(new RecordNotCreatedError('iam_organization')),
      })

    await expect(
      create.execute({
        name: 'Acme Viagens',
        slug: 'acme-viagens',
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.slugTaken)
    expect(organizationRepository.upsert).toHaveBeenCalledTimes(1)
  })

  it('reads the next free slug again when one was taken between the read and the write', async () => {
    const upsert = vi
      .fn()
      .mockRejectedValueOnce(new RecordNotCreatedError('iam_organization'))
      .mockResolvedValue(mockOrganization())
    const findMany = vi
      .fn()
      .mockResolvedValueOnce([])
      .mockResolvedValue([
        {
          slug: 'acme-viagens',
        },
      ])
    const { createOrganization: create } = createOrganization({
      findMany,
      upsert,
    })

    const organization = await create.execute({
      name: 'Acme Viagens',
    }, SYSTEM)

    expect(organization).toEqual(mockOrganization())
    expect(slugsWritten(upsert)).toEqual([
      'acme-viagens',
      'acme-viagens-1',
    ])
  })

  it('gives up with slug_taken after the founding attempts run out', async () => {
    const { createOrganization: create, organizationRepository } =
      createOrganization({
        upsert: vi
          .fn()
          .mockRejectedValue(new RecordNotCreatedError('iam_organization')),
      })

    await expect(
      create.execute({
        name: 'Acme Viagens',
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.slugTaken)
    expect(organizationRepository.upsert).toHaveBeenCalledTimes(
      ORGANIZATION_FOUNDING_ATTEMPTS,
    )
  })

  it('lets any other failure of the write through untouched', async () => {
    const failure = new Error('connection lost')
    const { createOrganization: create, organizationRepository } =
      createOrganization({
        upsert: vi.fn().mockRejectedValue(failure),
      })

    await expect(
      create.execute({
        name: 'Acme Viagens',
      }, SYSTEM),
    ).rejects.toBe(failure)
    expect(organizationRepository.upsert).toHaveBeenCalledTimes(1)
  })
})

describe('CreateOrganizationUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      CreateOrganizationUseCase,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    tables: iamTables,
  })

  let database: DatabaseCase
  let createOrganization: CreateOrganizationUseCase

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    createOrganization = database.get(CreateOrganizationUseCase)
  })


  databaseTest('gives each organization of the same name the next free slug, a deleted one counted as taken', async () => {
    const first = await createOrganization.execute({
      name: 'Acme Viagens',
    }, SYSTEM)

    await database.repository('iam_organization')
      .softDeleteById(first.organization_id, SYSTEM)

    const second = await createOrganization.execute({
      name: 'Acme Viagens',
    }, SYSTEM)

    expect([
      first.slug,
      second.slug,
    ]).toEqual([
      'acme-viagens',
      'acme-viagens-1',
    ])
    expect(second).toMatchObject({
      kind: 'customer',
      status: 'active',
// turystack:if workspaces
      workspace_mode: 'single',
// turystack:end
    })
  })

  databaseTest('answers slug_taken from the unique index when the reserved slug is held, writing nothing over it', async () => {
    const held = await createOrganization.execute({
      name: 'Acme Viagens',
      slug: 'acme-test',
    }, SYSTEM)

    await expect(
      createOrganization.execute({
        name: 'Outra',
        slug: 'acme-test',
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.slugTaken)

    const stored = await database.repository('iam_organization')
      .findById(held.organization_id, SYSTEM)

    expect(stored?.name).toBe('Acme Viagens')
  })
})
