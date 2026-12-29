// turystack:file-if workspaces
import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { trackEntity } from '@turystack/entity'
import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'
import { iamExceptions } from '@/support/iam.exceptions.js'
import {
  mockOrganization,
  type Organization,
  OrganizationUpdated,
} from '@/entities/organization/index.js'
import { UpdateOrganizationUseCase } from '@/use-cases/organization/update-organization/index.js'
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

const ORGANIZATION_ID: PrefixedId<'org'> = 'org_00UTbS6uO030GzsnP45TGzmy'

function updateOrganization({
  mode = 'single',
  taken = false,
  workspaces = 1,
}: {
  mode?: Organization['workspace_mode']
  taken?: boolean
  workspaces?: number
} = {}) {
  const organizationRepository = fakeRepository<'iam_organization'>({
    exists: taken,
    findByIdOrThrow: Object.assign(
      trackEntity(
        mockOrganization({
          workspace_mode: mode,
        }),
      ),
      {
        workspaces: Array.from(
          {
            length: workspaces,
          },
          (_, index) => ({
            workspace_id: `workspace-${index}`,
          }),
        ),
      },
    ),
    update: vi.fn(async (organization: Organization) => organization),
  })

  return {
    organizationRepository,
    updateOrganization: new UpdateOrganizationUseCase(organizationRepository, publisherService),
  }
}

describe('UpdateOrganizationUseCase', () => {
  beforeEach(() => {
    vi.mocked(publisherService.publish).mockClear()
  })

  it('writes only the fields asked, and announces each with what it was', async () => {
    const { organizationRepository, updateOrganization: update } =
      updateOrganization()

    const organization = await update.execute({
      name: 'Acme Turismo',
      organization_id: ORGANIZATION_ID,
    }, SYSTEM)

    expect(organization.name).toBe('Acme Turismo')
    expect(organizationRepository.exists).not.toHaveBeenCalled()
    expect(organizationRepository.update).toHaveBeenCalledWith(organization, SYSTEM)
    expect(publisherService.publish).toHaveBeenCalledWith(
      OrganizationUpdated,
      expect.objectContaining({
        changes: {
          name: {
            after: 'Acme Turismo',
            before: 'Acme Viagens',
          },
        },
        identifier: 'org_00UTbS6uO030GzsnP45TGzmy#2026-08-12T10:00:00.000Z',
      }),
    )
  })

  it('reads the organization with the ids of its workspaces in the same statement, and with nothing asked writes and announces nothing', async () => {
    const { organizationRepository, updateOrganization: update } =
      updateOrganization()

    await update.execute({
      organization_id: ORGANIZATION_ID,
    }, SYSTEM)

    const [id, notFound, options] =
      vi.mocked(organizationRepository.findByIdOrThrow).mock.calls[0] ?? []

    expect(id).toBe(ORGANIZATION_ID)
    expect(options?.with).toEqual({
      workspaces: {
        columns: {
          workspace_id: true,
        },
      },
    })
    expect((notFound as () => Error)()).toBeInstanceOf(
      iamExceptions.organizationNotFound,
    )
    expect(organizationRepository.update).not.toHaveBeenCalled()
    expect(publisherService.publish).not.toHaveBeenCalled()
  })

  it('writes and announces nothing when every field sent is the one it has', async () => {
    const { organizationRepository, updateOrganization: update } =
      updateOrganization()

    await update.execute({
      name: 'Acme Viagens',
      organization_id: ORGANIZATION_ID,
      workspace_mode: 'single',
    }, SYSTEM)

    expect(organizationRepository.update).not.toHaveBeenCalled()
    expect(publisherService.publish).not.toHaveBeenCalled()
  })

  it('moves to a free slug, checked against deleted organizations too', async () => {
    const { organizationRepository, updateOrganization: update } =
      updateOrganization()

    await update.execute({
      organization_id: ORGANIZATION_ID,
      slug: 'acme-turismo',
    }, SYSTEM)

    expect(
      readQuery(vi.mocked(organizationRepository.exists).mock.calls[0]?.[0]),
    ).toEqual({
      orderBy: undefined,
      where: {
        eq: [
          'slug',
          'acme-turismo',
        ],
      },
      withDeleted: true,
    })
    expect(publisherService.publish).toHaveBeenCalledWith(
      OrganizationUpdated,
      expect.objectContaining({
        changes: {
          slug: {
            after: 'acme-turismo',
            before: 'acme-viagens',
          },
        },
      }),
    )
  })

  it('keeps its own slug without asking whether it is taken', async () => {
    const { organizationRepository, updateOrganization: update } =
      updateOrganization({
        taken: true,
      })

    await update.execute({
      organization_id: ORGANIZATION_ID,
      slug: 'acme-viagens',
    }, SYSTEM)

    expect(organizationRepository.exists).not.toHaveBeenCalled()
    expect(organizationRepository.update).not.toHaveBeenCalled()
  })

  it('refuses a slug another organization holds, and writes nothing', async () => {
    const { organizationRepository, updateOrganization: update } =
      updateOrganization({
        taken: true,
      })

    await expect(
      update.execute({
        organization_id: ORGANIZATION_ID,
        slug: 'acme-turismo',
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.slugTaken)
    expect(organizationRepository.update).not.toHaveBeenCalled()
  })

  it('switches to many workspaces whatever it holds', async () => {
    const { updateOrganization: update } = updateOrganization({
      workspaces: 3,
    })

    await update.execute({
      organization_id: ORGANIZATION_ID,
      workspace_mode: 'multi',
    }, SYSTEM)

    expect(publisherService.publish).toHaveBeenCalledWith(
      OrganizationUpdated,
      expect.objectContaining({
        changes: {
          workspace_mode: {
            after: 'multi',
            before: 'single',
          },
        },
      }),
    )
  })

  it('goes back to a single workspace while it holds only one', async () => {
    const { updateOrganization: update } = updateOrganization({
      mode: 'multi',
      workspaces: 1,
    })

    await update.execute({
      organization_id: ORGANIZATION_ID,
      workspace_mode: 'single',
    }, SYSTEM)

    expect(publisherService.publish).toHaveBeenCalledWith(
      OrganizationUpdated,
      expect.objectContaining({
        changes: {
          workspace_mode: {
            after: 'single',
            before: 'multi',
          },
        },
      }),
    )
  })

  it('refuses a single workspace while it holds several, and writes nothing', async () => {
    const { organizationRepository, updateOrganization: update } =
      updateOrganization({
        mode: 'multi',
        workspaces: 2,
      })

    await expect(
      update.execute({
        organization_id: ORGANIZATION_ID,
        workspace_mode: 'single',
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.singleWorkspaceOrganization)
    expect(organizationRepository.update).not.toHaveBeenCalled()
  })

})

describe('UpdateOrganizationUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      UpdateOrganizationUseCase,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    tables: iamTables,
  })

  let database: DatabaseCase
  let updateOrganization: UpdateOrganizationUseCase

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    updateOrganization = database.get(UpdateOrganizationUseCase)
  })

  async function organization(slug: string, workspaces: string[]) {
    const created = await database.repository('iam_organization').insert({
      kind: 'customer',
      name: slug,
      slug,
      status: 'active',
      workspace_mode: 'multi',
    }, SYSTEM)

    for (const [index, name] of workspaces.entries()) {
      await database.repository('iam_workspace').insert({
        is_default: index === 0,
        name,
        organization_id: created.organization_id,
        slug: name,
      }, SYSTEM)
    }

    return created.organization_id
  }


  databaseTest('refuses a single workspace while the organization holds two, and allows it once one is deleted', async () => {
    const organizationId = await organization('acme', [
      'default',
      'operacoes',
    ])

    await expect(
      updateOrganization.execute({
        organization_id: organizationId,
        workspace_mode: 'single',
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.singleWorkspaceOrganization)

    const operations = await database.repository('iam_workspace').findFirstOrThrow(
      { ...SYSTEM,
        where: (fields, { eq }) => eq(fields.slug, 'operacoes'),
      },
      () => new Error('no operacoes workspace'),
    )

    await database.repository('iam_workspace').softDeleteById(operations.workspace_id, SYSTEM)

    await expect(
      updateOrganization.execute({
        organization_id: organizationId,
        workspace_mode: 'single',
      }, {
        reader: {
          kind: 'team',
          organization_id: organizationId,
        },
      }),
    ).resolves.toMatchObject({
      workspace_mode: 'single',
    })
  })

  databaseTest('refuses a slug another organization held, even deleted, and renames on a free one', async () => {
    const acme = await organization('acme', [
      'default',
    ])
    const gone = await organization('globex', [
      'default',
    ])

    await database.repository('iam_organization').softDeleteById(gone, SYSTEM)

    await expect(
      updateOrganization.execute({
        organization_id: acme,
        slug: 'globex',
      }, {
        reader: {
          kind: 'team',
          organization_id: acme,
        },
      }),
    ).rejects.toThrow(iamExceptions.slugTaken)
    await expect(
      updateOrganization.execute({
        name: 'Acme Turismo',
        organization_id: acme,
        slug: 'acme-turismo',
      }, SYSTEM),
    ).resolves.toMatchObject({
      name: 'Acme Turismo',
      slug: 'acme-turismo',
      workspace_mode: 'multi',
    })
  })

  databaseTest('answers not found for an organization that does not exist', async () => {
    await expect(
      updateOrganization.execute({
        name: 'Ghost',
        organization_id: 'org_00UTbS6uO030GzsnP45TGzpR',
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.organizationNotFound)
  })
})
