// turystack:file-if workspaces
import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { describe, expect, it, vi } from 'vitest'
import { ContextModule } from '@turystack/nestjs-context'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { iamTables } from '@/database.tables.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'

import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'

import { DeleteOrganizationWorkspacesUseCase } from '@/use-cases/workspace/delete-organization-workspaces/index.js'
import {
  mockWorkspace,
  WorkspaceDeleted,
} from '@/entities/workspace/index.js'
import type { PublisherService } from '@turystack/nestjs-events/publisher'

const SYSTEM = {
  reader: systemReader(),
}


const publisherService = {
  publish: vi.fn(),
} as unknown as PublisherService

describe('DeleteOrganizationWorkspacesUseCase', () => {
  it('soft deletes every workspace of the organization, the default one too', async () => {
    const workspaceRepository = fakeRepository<'iam_workspace'>({
      softDeleteMany: [
        mockWorkspace(),
      ],
    })
    const discardOrganizationWorkspaces = new DeleteOrganizationWorkspacesUseCase(
      workspaceRepository,
      publisherService,
    )

    await discardOrganizationWorkspaces.execute({
      organization_id: 'org_00UTbS6uO030GzsnP45TGzmy',
    }, SYSTEM)

    expect(
      readQuery(
        vi.mocked(workspaceRepository.softDeleteMany).mock.calls[0]?.[0],
      ).where,
    ).toEqual({
      eq: [
        'organization_id',
        'org_00UTbS6uO030GzsnP45TGzmy',
      ],
    })
    expect(publisherService.publish).toHaveBeenCalledWith(
      WorkspaceDeleted,
      expect.objectContaining({
        identifier: 'wks_00UTbSSHa02u9JdR1lZSjsKO#2026-09-07T09:41:33.000Z',
      }),
    )
  })
})

describe('DeleteOrganizationWorkspacesUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      DeleteOrganizationWorkspacesUseCase,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    tables: iamTables,
  })

  let database: DatabaseCase
  let deleteOrganizationWorkspaces: DeleteOrganizationWorkspacesUseCase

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
    deleteOrganizationWorkspaces = database.get(DeleteOrganizationWorkspacesUseCase)
  })

  databaseTest('soft deletes every workspace of the organization, and no other organization’s', async () => {
    const acme = await organization('acme')
    const globex = await organization('globex')

    await workspaceOf(acme.organization_id, 'sales')
    await workspaceOf(acme.organization_id, 'support')
    const kept = await workspaceOf(globex.organization_id, 'sales')

    const workspacesDeleted = await deleteOrganizationWorkspaces.execute({
      organization_id: acme.organization_id,
    }, SYSTEM)

    expect(workspacesDeleted).toHaveLength(2)

    expect(
      (await database.repository('iam_workspace').findMany(SYSTEM)).map(
        (workspace) => workspace.workspace_id,
      ),
    ).toEqual([
      kept.workspace_id,
    ])
  })
})
