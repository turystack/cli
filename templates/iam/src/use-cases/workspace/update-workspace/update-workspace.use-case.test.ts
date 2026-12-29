// turystack:file-if workspaces
import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ContextModule } from '@turystack/nestjs-context'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { iamTables } from '@/database.tables.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'

import { trackEntity } from '@turystack/entity'
import { fakeRepository } from '@turystack/nestjs-database/testing'

import { iamExceptions } from '@/support/iam.exceptions.js'

import {
  mockWorkspace,
  type Workspace,
  WorkspaceUpdated,
} from '@/entities/workspace/index.js'
import { UpdateWorkspaceUseCase } from '@/use-cases/workspace/update-workspace/index.js'
import type { PublisherService } from '@turystack/nestjs-events/publisher'

const SYSTEM = {
  reader: systemReader(),
}


const publisherService = {
  publish: vi.fn(),
} as unknown as PublisherService

const ORGANIZATION_ID: PrefixedId<'org'> = 'org_00UTbS6uO030GzsnP45TGzmy'
const WORKSPACE_ID: PrefixedId<'wks'> = 'wks_00UTbSSHa02u9JdR1lZSjsKO'

function renameWorkspace() {
  const workspaceRepository = fakeRepository<'iam_workspace'>({
    findFirstOrThrow: trackEntity(mockWorkspace()),
    update: vi.fn(async (workspace: Workspace) => workspace),
  })

  return {
    renameWorkspace: new UpdateWorkspaceUseCase(workspaceRepository, publisherService),
    workspaceRepository,
  }
}

describe('UpdateWorkspaceUseCase', () => {
  beforeEach(() => {
    vi.mocked(publisherService.publish).mockClear()
  })

  it('writes the new name only, and announces it with what it was', async () => {
    const { renameWorkspace: rename, workspaceRepository } = renameWorkspace()

    const workspace = await rename.execute({
      name: 'Operações Sul',
      organization_id: ORGANIZATION_ID,
      workspace_id: WORKSPACE_ID,
    }, SYSTEM)

    const notFound = vi.mocked(workspaceRepository.findFirstOrThrow).mock
      .calls[0]?.[1] as () => Error

    expect(workspace.name).toBe('Operações Sul')
    expect(workspaceRepository.update).toHaveBeenCalledWith(workspace, SYSTEM)
    expect(notFound()).toBeInstanceOf(iamExceptions.workspaceNotFound)
    expect(publisherService.publish).toHaveBeenCalledWith(
      WorkspaceUpdated,
      expect.objectContaining({
        changes: {
          name: {
            after: 'Operações Sul',
            before: 'Operações',
          },
        },
        identifier: 'wks_00UTbSSHa02u9JdR1lZSjsKO#2026-09-07T09:41:33.000Z',
      }),
    )
  })

  it('writes and announces nothing when the name is the one it has', async () => {
    const { renameWorkspace: rename, workspaceRepository } = renameWorkspace()

    const workspace = await rename.execute({
      name: 'Operações',
      organization_id: ORGANIZATION_ID,
      workspace_id: WORKSPACE_ID,
    }, SYSTEM)

    expect(workspace.name).toBe('Operações')
    expect(workspaceRepository.update).not.toHaveBeenCalled()
    expect(publisherService.publish).not.toHaveBeenCalled()
  })

})

describe('UpdateWorkspaceUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      UpdateWorkspaceUseCase,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    tables: iamTables,
  })

  let database: DatabaseCase
  let updateWorkspace: UpdateWorkspaceUseCase

  async function organization(slug: string) {
    return database.repository('iam_organization').insert({
      kind: 'customer',
      name: `Acme ${slug}`,
      slug,
    }, SYSTEM)
  }

  async function workspaceOf(organizationId: PrefixedId<'org'>, slug: string) {
    return database.repository('iam_workspace').insert({
      is_default: false,
      name: slug,
      organization_id: organizationId,
      slug,
    }, SYSTEM)
  }

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    updateWorkspace = database.get(UpdateWorkspaceUseCase)
  })

  databaseTest('renames the organization’s workspace, and refuses another organization’s', async () => {
    const acme = await organization('acme')
    const globex = await organization('globex')
    const sales = await workspaceOf(acme.organization_id, 'sales')
    const foreign = await workspaceOf(globex.organization_id, 'sales')

    await updateWorkspace.execute({
      name: 'Vendas',
      organization_id: acme.organization_id,
      workspace_id: sales.workspace_id,
    }, SYSTEM)

    await expect(
      updateWorkspace.execute({
        name: 'Vendas',
        organization_id: acme.organization_id,
        workspace_id: foreign.workspace_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.workspaceNotFound)
    expect(
      (await database.repository('iam_workspace').findById(sales.workspace_id, SYSTEM))?.name,
    ).toBe('Vendas')
    expect(
      (await database.repository('iam_workspace').findById(foreign.workspace_id, SYSTEM))?.name,
    ).toBe('sales')
  })

  databaseTest('leaves the row as it was when the name sent is the one it has', async () => {
    const acme = await organization('acme')
    const sales = await workspaceOf(acme.organization_id, 'sales')

    await updateWorkspace.execute({
      name: 'sales',
      organization_id: acme.organization_id,
      workspace_id: sales.workspace_id,
    }, SYSTEM)

    expect(
      (await database.repository('iam_workspace').findById(sales.workspace_id, SYSTEM))?.updated_at,
    ).toEqual(sales.updated_at)
  })
})
