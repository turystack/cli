// turystack:file-if workspaces
import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { describe, expect, it, vi } from 'vitest'
import { ContextModule } from '@turystack/nestjs-context'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { iamTables } from '@/database.tables.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'

import { fakeRepository } from '@turystack/nestjs-database/testing'

import { iamExceptions } from '@/support/iam.exceptions.js'

import {
  mockWorkspace,
  WorkspaceDeleted,
} from '@/entities/workspace/index.js'
import { DeleteWorkspaceUseCase } from '@/use-cases/workspace/delete-workspace/index.js'
import type { PublisherService } from '@turystack/nestjs-events/publisher'

const SYSTEM = {
  reader: systemReader(),
}


const publisherService = {
  publish: vi.fn(),
} as unknown as PublisherService

const ORGANIZATION_ID: PrefixedId<'org'> = 'org_00UTbS6uO030GzsnP45TGzmy'
const WORKSPACE_ID: PrefixedId<'wks'> = 'wks_00UTbSSHa02u9JdR1lZSjsKO'

function discardWorkspace(workspace = mockWorkspace()) {
  const workspaceRepository = fakeRepository<'iam_workspace'>({
    findFirstOrThrow: workspace,
    softDeleteById: workspace,
  })

  return {
    discardWorkspace: new DeleteWorkspaceUseCase(workspaceRepository, publisherService),
    workspaceRepository,
  }
}

describe('DeleteWorkspaceUseCase', () => {
  it('soft deletes a workspace of the organization and answers it as it was', async () => {
    const { discardWorkspace: discard, workspaceRepository } =
      discardWorkspace()

    const workspace = await discard.execute({
      organization_id: ORGANIZATION_ID,
      workspace_id: WORKSPACE_ID,
    }, SYSTEM)

    expect(workspace).toEqual(mockWorkspace())
    expect(workspaceRepository.softDeleteById).toHaveBeenCalledWith(
      WORKSPACE_ID, SYSTEM,
    )
    expect(publisherService.publish).toHaveBeenCalledWith(
      WorkspaceDeleted,
      expect.objectContaining({
        identifier: 'wks_00UTbSSHa02u9JdR1lZSjsKO#2026-09-07T09:41:33.000Z',
      }),
    )
  })

  it('answers not found when no workspace has the id', async () => {
    const { discardWorkspace: discard, workspaceRepository } =
      discardWorkspace()

    await discard.execute({
      organization_id: ORGANIZATION_ID,
      workspace_id: WORKSPACE_ID,
    }, SYSTEM)

    const notFound = vi.mocked(workspaceRepository.findFirstOrThrow).mock
      .calls[0]?.[1] as () => Error

    expect(notFound()).toBeInstanceOf(iamExceptions.workspaceNotFound)
  })

  it('refuses the default workspace, and deletes nothing', async () => {
    const { discardWorkspace: discard, workspaceRepository } = discardWorkspace(
      mockWorkspace({
        is_default: true,
      }),
    )

    await expect(
      discard.execute({
        organization_id: ORGANIZATION_ID,
        workspace_id: WORKSPACE_ID,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.defaultWorkspace)
    expect(workspaceRepository.softDeleteById).not.toHaveBeenCalled()
  })
})

describe('DeleteWorkspaceUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      DeleteWorkspaceUseCase,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    tables: iamTables,
  })

  let database: DatabaseCase
  let deleteWorkspace: DeleteWorkspaceUseCase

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
    deleteWorkspace = database.get(DeleteWorkspaceUseCase)
  })

  databaseTest('soft deletes the organization’s workspace', async () => {
    const acme = await organization('acme')
    const sales = await workspaceOf(acme.organization_id, 'sales')

    const workspaceDeleted = await deleteWorkspace.execute({
      organization_id: acme.organization_id,
      workspace_id: sales.workspace_id,
    }, SYSTEM)

    expect(workspaceDeleted.workspace_id).toBe(sales.workspace_id)
    expect(
      await database.repository('iam_workspace').findById(sales.workspace_id, SYSTEM),
    ).toBeUndefined()
  })

  databaseTest('refuses the default workspace and another organization’s, and keeps both', async () => {
    const acme = await organization('acme')
    const globex = await organization('globex')
    const fallback = await database.repository('iam_workspace').insert({
      is_default: true,
      name: 'Default',
      organization_id: acme.organization_id,
      slug: 'default',
    }, SYSTEM)
    const foreign = await workspaceOf(globex.organization_id, 'sales')

    await expect(
      deleteWorkspace.execute({
        organization_id: acme.organization_id,
        workspace_id: fallback.workspace_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.defaultWorkspace)
    await expect(
      deleteWorkspace.execute({
        organization_id: acme.organization_id,
        workspace_id: foreign.workspace_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.workspaceNotFound)
    expect(await database.repository('iam_workspace').findMany(SYSTEM)).toHaveLength(2)
  })
})
