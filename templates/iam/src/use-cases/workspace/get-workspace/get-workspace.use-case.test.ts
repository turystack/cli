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

import { mockWorkspace } from '@/entities/workspace/index.js'
import { GetWorkspaceUseCase } from '@/use-cases/workspace/get-workspace/index.js'

const SYSTEM = {
  reader: systemReader(),
}


const ORGANIZATION_ID: PrefixedId<'org'> = 'org_00UTbS6uO030GzsnP45TGzmy'
const WORKSPACE_ID: PrefixedId<'wks'> = 'wks_00UTbSSHa02u9JdR1lZSjsKO'

function getWorkspace() {
  const workspaceRepository = fakeRepository<'iam_workspace'>({
    findFirstOrThrow: mockWorkspace(),
  })

  return {
    getWorkspace: new GetWorkspaceUseCase(workspaceRepository),
    workspaceRepository,
  }
}

describe('GetWorkspaceUseCase', () => {
  it('reads a workspace of the organization', async () => {
    const { getWorkspace: get, workspaceRepository } = getWorkspace()

    await expect(
      get.execute({
        organization_id: ORGANIZATION_ID,
        workspace_id: WORKSPACE_ID,
      }, SYSTEM),
    ).resolves.toEqual(mockWorkspace())

    const notFound = vi.mocked(workspaceRepository.findFirstOrThrow).mock
      .calls[0]?.[1] as () => Error

    expect(notFound()).toBeInstanceOf(iamExceptions.workspaceNotFound)
  })

})

describe('GetWorkspaceUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      GetWorkspaceUseCase,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    tables: iamTables,
  })

  let database: DatabaseCase
  let getWorkspace: GetWorkspaceUseCase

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
    getWorkspace = database.get(GetWorkspaceUseCase)
  })

  databaseTest('reads the organization’s workspace, and answers not found from another organization or once removed', async () => {
    const acme = await organization('acme')
    const globex = await organization('globex')
    const sales = await workspaceOf(acme.organization_id, 'sales')

    expect(
      await getWorkspace.execute({
        organization_id: acme.organization_id,
        workspace_id: sales.workspace_id,
      }, SYSTEM),
    ).toMatchObject({
      slug: 'sales',
    })
    await expect(
      getWorkspace.execute({
        organization_id: globex.organization_id,
        workspace_id: sales.workspace_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.workspaceNotFound)

    await database.repository('iam_workspace').softDeleteById(sales.workspace_id, SYSTEM)

    await expect(
      getWorkspace.execute({
        organization_id: acme.organization_id,
        workspace_id: sales.workspace_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.workspaceNotFound)
  })
})
