// turystack:file-if workspaces
import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { describe, expect, it } from 'vitest'
import { ContextModule } from '@turystack/nestjs-context'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { iamTables } from '@/database.tables.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'

import { fakeRepository } from '@turystack/nestjs-database/testing'

import { mockWorkspace } from '@/entities/workspace/index.js'
import { ListWorkspacesUseCase } from '@/use-cases/workspace/list-workspaces/index.js'

const SYSTEM = {
  reader: systemReader(),
}


const ORGANIZATION_ID: PrefixedId<'org'> = 'org_00UTbS6uO030GzsnP45TGzmy'

describe('ListWorkspacesUseCase', () => {
  it('pages the organization’s workspaces, each with what may be done to it', async () => {
    const workspaceRepository = fakeRepository<'iam_workspace'>({
      findPage: {
        data: [
          mockWorkspace({
            is_default: true,
            name: 'Acme Viagens',
            slug: 'default',
            workspace_id: 'wks_00UTbSSHa02u9JdR1lZSjsKP',
          }),
          mockWorkspace(),
        ],
        total: 2,
      },
    })
    const listWorkspaces = new ListWorkspacesUseCase(workspaceRepository)

    const page = await listWorkspaces.execute({
      organization_id: ORGANIZATION_ID,
      query: {
        pagination: {
          limit: 20,
          mode: 'page',
          page: 1,
        },
        sort: [
          {
            direction: 'asc',
            field: 'name',
          },
        ],
      },
    }, SYSTEM)

    expect(workspaceRepository.findPage).toHaveBeenCalledWith({ ...SYSTEM,
      pagination: {
        limit: 20,
        mode: 'page',
        page: 1,
      },
      sort: [
        {
          direction: 'asc',
          field: 'name',
        },
      ],
      where: {
        organization_id: ORGANIZATION_ID,
      },
    })
    expect(page).toMatchObject({
      data: [
        {
          is_default: true,
          slug: 'default',
        },
        {
          is_default: false,
          name: 'Operações',
          slug: 'operacoes',
        },
      ],
      total: 2,
    })
    expect(page.data[0]?.can.delete).toMatchObject({
      allowed: false,
    })
    expect(page.data[1]?.can.delete).toMatchObject({
      allowed: true,
    })
  })
})

describe('ListWorkspacesUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      ListWorkspacesUseCase,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    tables: iamTables,
  })

  let database: DatabaseCase
  let listWorkspaces: ListWorkspacesUseCase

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
    listWorkspaces = database.get(ListWorkspacesUseCase)
  })

  databaseTest('pages the organization’s live workspaces only, in the order asked', async () => {
    const acme = await organization('acme')
    const globex = await organization('globex')

    await workspaceOf(acme.organization_id, 'support')
    await workspaceOf(acme.organization_id, 'sales')
    const gone = await workspaceOf(acme.organization_id, 'archive')

    await workspaceOf(globex.organization_id, 'finance')
    await database.repository('iam_workspace').softDeleteById(gone.workspace_id, SYSTEM)

    const page = await listWorkspaces.execute({
      organization_id: acme.organization_id,
      query: {
        pagination: {
          limit: 20,
          mode: 'page',
          page: 1,
        },
        sort: [
          {
            direction: 'asc',
            field: 'name',
          },
        ],
      },
    }, SYSTEM)

    expect(page.data.map((workspace) => workspace.name)).toEqual([
      'sales',
      'support',
    ])
  })
})
