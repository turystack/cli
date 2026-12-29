// turystack:file-if workspaces
import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { describe, expect, it, vi } from 'vitest'
import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'
import { iamExceptions } from '@/support/iam.exceptions.js'
import { mockOrganization } from '@/entities/organization/index.js'
import {
  mockWorkspace,
  WorkspaceCreated,
} from '@/entities/workspace/index.js'
import { CreateWorkspaceUseCase } from '@/use-cases/workspace/create-workspace/index.js'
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

function createWorkspace({
  landing = Object.assign(
    mockWorkspace({
      is_default: true,
      slug: 'default',
    }),
    {
      organization: mockOrganization({
        workspace_mode: 'multi',
      }),
    },
  ),
  taken = false,
}: {
  landing?: unknown
  taken?: boolean
} = {}) {
  const workspaceRepository = fakeRepository<'iam_workspace'>({
    exists: taken,
    findFirst: landing,
    insert: mockWorkspace(),
  })

  return {
    createWorkspace: new CreateWorkspaceUseCase(workspaceRepository, publisherService),
    workspaceRepository,
  }
}

describe('CreateWorkspaceUseCase', () => {
  it('writes the default workspace an organization is born with, without reading its mode', async () => {
    const { createWorkspace: create, workspaceRepository } = createWorkspace()

    await create.execute({
      is_default: true,
      name: 'Acme Viagens',
      organization_id: ORGANIZATION_ID,
    }, SYSTEM)

    expect(workspaceRepository.findFirst).not.toHaveBeenCalled()
    expect(workspaceRepository.insert).toHaveBeenCalledWith({
      is_default: true,
      name: 'Acme Viagens',
      organization_id: ORGANIZATION_ID,
      slug: 'default',
    }, SYSTEM)
    expect(publisherService.publish).toHaveBeenCalledWith(
      WorkspaceCreated,
      expect.objectContaining({
        workspace_id: 'wks_00UTbSSHa02u9JdR1lZSjsKO',
      }),
    )
  })

  it('adds a workspace under the slug of its name to an organization of many workspaces', async () => {
    const { createWorkspace: create, workspaceRepository } = createWorkspace()

    const workspace = await create.execute({
      name: 'Operações Sul',
      organization_id: ORGANIZATION_ID,
    }, SYSTEM)

    expect(workspace).toEqual(mockWorkspace())
    expect(workspaceRepository.insert).toHaveBeenCalledWith({
      is_default: false,
      name: 'Operações Sul',
      organization_id: ORGANIZATION_ID,
      slug: 'operacoes-sul',
    }, SYSTEM)
  })

  it('reads the mode through the organization of its default workspace, in one statement', async () => {
    const { createWorkspace: create, workspaceRepository } = createWorkspace()

    await create.execute({
      name: 'Operações Sul',
      organization_id: ORGANIZATION_ID,
    }, SYSTEM)

    const [landing] =
      vi.mocked(workspaceRepository.findFirst).mock.calls[0] ?? []
    const [taken] = vi.mocked(workspaceRepository.exists).mock.calls[0] ?? []

    expect(readQuery(landing).where).toEqual({
      and: [
        {
          eq: [
            'organization_id',
            ORGANIZATION_ID,
          ],
        },
        {
          eq: [
            'is_default',
            true,
          ],
        },
      ],
    })
    expect(landing?.with).toEqual({
      organization: true,
    })
    expect(readQuery(taken)).toMatchObject({
      where: {
        and: [
          {
            eq: [
              'organization_id',
              ORGANIZATION_ID,
            ],
          },
          {
            eq: [
              'slug',
              'operacoes-sul',
            ],
          },
        ],
      },
      withDeleted: true,
    })
  })

  it('refuses a second workspace in a single-workspace organization', async () => {
    const { createWorkspace: create, workspaceRepository } = createWorkspace({
      landing: Object.assign(
        mockWorkspace({
          is_default: true,
        }),
        {
          organization: mockOrganization(),
        },
      ),
    })

    await expect(
      create.execute({
        name: 'Operações Sul',
        organization_id: ORGANIZATION_ID,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.singleWorkspaceOrganization)
    expect(workspaceRepository.insert).not.toHaveBeenCalled()
  })

  it('answers organization not found when it has no default workspace', async () => {
    const { createWorkspace: create, workspaceRepository } = createWorkspace({
      landing: undefined,
    })
    vi.mocked(workspaceRepository.findFirst).mockResolvedValue(undefined)

    await expect(
      create.execute({
        name: 'Operações Sul',
        organization_id: ORGANIZATION_ID,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.organizationNotFound)
  })

  it('answers organization not found when the default workspace comes without its organization', async () => {
    const { createWorkspace: create } = createWorkspace({
      landing: Object.assign(mockWorkspace(), {
        organization: null,
      }),
    })

    await expect(
      create.execute({
        name: 'Operações Sul',
        organization_id: ORGANIZATION_ID,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.organizationNotFound)
  })

  it('refuses a name whose slug a workspace of the organization holds, deleted or not', async () => {
    const { createWorkspace: create, workspaceRepository } = createWorkspace({
      taken: true,
    })

    await expect(
      create.execute({
        name: 'Operações',
        organization_id: ORGANIZATION_ID,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.workspaceAlreadyExists)
    expect(workspaceRepository.insert).not.toHaveBeenCalled()
  })
})

describe('CreateWorkspaceUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      CreateWorkspaceUseCase,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    tables: iamTables,
  })

  let database: DatabaseCase
  let createWorkspace: CreateWorkspaceUseCase

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    createWorkspace = database.get(CreateWorkspaceUseCase)
  })

  async function founded(slug: string, workspaceMode: 'multi' | 'single') {
    const organization = await database.repository('iam_organization').insert({
      kind: 'customer',
      name: slug,
      slug,
      status: 'active',
      workspace_mode: workspaceMode,
    }, SYSTEM)

    await createWorkspace.execute({
      is_default: true,
      name: slug,
      organization_id: organization.organization_id,
    }, SYSTEM)

    return organization.organization_id
  }


  databaseTest('adds a workspace to an organization of many, reading its mode through the default workspace', async () => {
    const organizationId = await founded('acme', 'multi')

    const workspace = await createWorkspace.execute({
      name: 'Operações Sul',
      organization_id: organizationId,
    }, SYSTEM)

    expect(workspace).toMatchObject({
      is_default: false,
      name: 'Operações Sul',
      organization_id: organizationId,
      slug: 'operacoes-sul',
    })
  })

  databaseTest('refuses a second workspace in an organization of one', async () => {
    const organizationId = await founded('acme', 'single')

    await expect(
      createWorkspace.execute({
        name: 'Operações Sul',
        organization_id: organizationId,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.singleWorkspaceOrganization)
  })

  databaseTest('refuses a slug a deleted workspace of the organization still holds, but not one of another organization', async () => {
    const acme = await founded('acme', 'multi')
    const globex = await founded('globex', 'multi')
    const gone = await createWorkspace.execute({
      name: 'Operações',
      organization_id: acme,
    }, SYSTEM)

    await database.repository('iam_workspace').softDeleteById(gone.workspace_id, SYSTEM)

    await expect(
      createWorkspace.execute({
        name: 'Operações',
        organization_id: acme,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.workspaceAlreadyExists)
    await expect(
      createWorkspace.execute({
        name: 'Operações',
        organization_id: globex,
      }, SYSTEM),
    ).resolves.toMatchObject({
      slug: 'operacoes',
    })
  })

  databaseTest('answers organization not found for an organization without a default workspace', async () => {
    const organization = await database.repository('iam_organization').insert({
      kind: 'customer',
      name: 'Bare',
      slug: 'bare',
      status: 'active',
      workspace_mode: 'multi',
    }, SYSTEM)

    await expect(
      createWorkspace.execute({
        name: 'Operações',
        organization_id: organization.organization_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.organizationNotFound)
  })
})
