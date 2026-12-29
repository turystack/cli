import { describe, expect } from 'vitest'

import { ContextModule, systemReader } from '@turystack/nestjs-context'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'

import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { iamTables } from '@/database.tables.js'
import {
  PERMISSION_CATALOGUE_PAGE_MAX,
  type PermissionListQuery,
  PERMISSIONS,
} from '@/entities/permission/index.js'
import { SeedIam } from '@/support/iam.seed.js'
import { ListPermissionsUseCase } from '@/use-cases/permission/list-permissions/index.js'

const SYSTEM = {
  reader: systemReader(),
}

const WHOLE: PermissionListQuery = {
  pagination: {
    limit: PERMISSION_CATALOGUE_PAGE_MAX,
    mode: 'page',
    page: 1,
  },
  sort: [
    {
      direction: 'asc',
      field: 'key',
    },
  ],
}

function keysOf(...audiences: string[]) {
  return PERMISSIONS.filter((permission) =>
    audiences.includes(permission.audience),
  )
    .map((permission) => permission.key)
    .sort()
}

describe('ListPermissionsUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      ListPermissionsUseCase,
      SeedIam,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let listPermissions: ListPermissionsUseCase

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    listPermissions = database.get(ListPermissionsUseCase)
  })

  databaseTest('lists only the keys of the audiences asked, each with its group, title and description', async () => {
    const { data } = await listPermissions.execute({
      audiences: [
        'backoffice',
      ],
      query: WHOLE,
    }, SYSTEM)

    expect(data.map((permission) => permission.key).sort()).toEqual(
      keysOf('backoffice'),
    )
    expect(data).toContainEqual({
      audience: 'backoffice',
      description: 'Invite a person to the team.',
      group: 'member',
      is_always_granted: false,
      key: 'backoffice:member.invite',
      title: 'Invite people',
    })
  })

  databaseTest('holds the keys of the platform and of its customers in one page', async () => {
    const { data, meta } = await listPermissions.execute({
      audiences: [
        'backoffice',
        'customer',
      ],
      query: WHOLE,
    }, SYSTEM)

    expect(data.map((permission) => permission.key).sort()).toEqual(
      keysOf('backoffice', 'customer'),
    )
    expect(meta).toMatchObject({
      total_items: data.length,
      total_pages: 1,
    })
  })

  databaseTest('says which keys every role gives, so no role screen offers them', async () => {
    const { data } = await listPermissions.execute({
      audiences: [
        'backoffice',
      ],
      query: WHOLE,
    }, SYSTEM)
    const given = data
      .filter((permission) => permission.is_always_granted)
      .map((permission) => permission.key)

    expect(given).toEqual(
      expect.arrayContaining([
        'backoffice:profile.read',
        'backoffice:session.revoke',
      ]),
    )
    expect(given).not.toContain('backoffice:role.read')
  })

  databaseTest('pages by the key, and finds a key by what it reads like', async () => {
    const first = await listPermissions.execute({
      audiences: [
        'backoffice',
      ],
      query: {
        ...WHOLE,
        pagination: {
          limit: 2,
          mode: 'page',
          page: 1,
        },
      },
    }, SYSTEM)
    const found = await listPermissions.execute({
      audiences: [
        'backoffice',
      ],
      query: {
        ...WHOLE,
        search: {
          fields: [
            'key',
          ],
          mode: 'contains',
          term: 'member.invite',
        },
      },
    }, SYSTEM)

    expect(first.data).toHaveLength(2)
    expect(first.meta).toMatchObject({
      total_items: keysOf('backoffice').length,
    })
    expect(found.data.map((permission) => permission.key)).toEqual([
      'backoffice:member.invite',
    ])
  })

  databaseTest('leaves out a stored key the catalogue no longer has', async () => {
    await database.repository('iam_permission').insert({
      audience: 'backoffice',
      description: 'A key the product retired.',
      key: 'backoffice:retired.read',
    }, SYSTEM)

    const { data } = await listPermissions.execute({
      audiences: [
        'backoffice',
      ],
      query: WHOLE,
    }, SYSTEM)

    expect(data.map((permission) => permission.key)).not.toContain(
      'backoffice:retired.read',
    )
  })
})
