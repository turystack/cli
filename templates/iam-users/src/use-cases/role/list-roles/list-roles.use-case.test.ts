import { systemReader } from '@turystack/nestjs-context'
import { describe, expect, it, vi } from 'vitest'
import { fakeRepository } from '@turystack/nestjs-database/testing'
import type { Actor } from '@/support/iam.authority.js'
import { mockRole, type Role, type RoleListQuery } from '@/entities/role/index.js'
import { ListRolesUseCase } from '@/use-cases/role/list-roles/index.js'
import { ContextModule } from '@turystack/nestjs-context'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { SeedIam } from '@/support/iam.seed.js'
import { iamTables } from '@/database.tables.js'
import {
  Invitation,
  mockInvitedContact,
} from '@/entities/invitation/index.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { mockUserContacts } from '@/entities/user/index.js'

const SYSTEM = {
  reader: systemReader(),
}

const actor: Actor = {
  permissions: [
    'backoffice:member.read',
    'backoffice:role.read',
  ],
  user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
}

describe('ListRolesUseCase', () => {
  it('pages the shipped roles and the written ones, each with what the actor may do to it', async () => {
    const shipped = Object.assign(mockRole(), {
      invitations: [],
      user_roles: [
        {
          user_role_id: 'uro_00UTbSdqC02wF1qAH06PRpRo',
        },
      ],
      role_permissions: [],
    })
    const own = Object.assign(
      mockRole({
        key: 'equipe-financeira',
        audience: 'platform',
        name: 'Equipe Financeira',
        role_id: 'rol_00UTbRnXx02ycDK28bqmNXV2',
      }),
      {
        invitations: [
          {
            status: 'pending',
          },
        ],
        user_roles: [],
        role_permissions: [
          {
            permission: {
              key: 'backoffice:member.read',
            },
          },
        ],
      },
    )
    const roleRepository = fakeRepository<'iam_role'>({
      findPage: {
        data: [
          shipped,
          own,
        ],
        meta: {
          total: 2,
        },
      },
    })
    const listRoles = new ListRolesUseCase(roleRepository)
    const pagination = {
      limit: 20,
      mode: 'page',
      page: 1,
    } as const

    const page = await listRoles.execute({
      actor,
      query: {
        pagination,
        sort: [
          {
            direction: 'asc',
            field: 'name',
          },
          {
            direction: 'desc',
            field: 'created_at',
          },
        ],
      },
    }, SYSTEM)

    const [query] = vi.mocked(roleRepository.findPage).mock.calls[0] ?? []

    expect(query).toMatchObject({
      pagination,
      sort: [
        {
          direction: 'asc',
          field: 'name',
        },
        {
          direction: 'desc',
          field: 'created_at',
        },
      ],
    })
    expect(query?.with).toMatchObject({
      invitations: {
        columns: {
          status: true,
        },
      },
      user_roles: {
        limit: 1,
      },
    })
    expect(page.meta).toEqual({
      total: 2,
    })
    expect(page.data).toEqual([
      expect.objectContaining({
        can: {
          delete: {
            allowed: false,
            reason: 'iam.role_not_editable',
          },
          update: {
            allowed: false,
            reason: 'iam.role_not_editable',
          },
        },
        key: 'operator',
      }),
      expect.objectContaining({
        can: {
          delete: {
            allowed: false,
            reason: 'iam.role_in_use',
          },
          update: {
            allowed: true,
            reason: null,
          },
        },
        key: 'equipe-financeira',
        permissions: [
          'backoffice:member.read',
        ],
      }),
    ])
  })
  it('narrows to one side of the product and to the term typed, searched in the name column', async () => {
    const roleRepository = fakeRepository<'iam_role'>({
      findPage: {
        data: [],
        meta: {
          total: 0,
        },
      },
    })
    const listRoles = new ListRolesUseCase(roleRepository)

    await listRoles.execute({
      actor,
      query: {
        audience: {
          operator: 'in',
          values: [
            'platform',
          ],
        },
        pagination: {
          limit: 20,
          mode: 'page',
          page: 1,
        },
        search: {
          fields: [
            'name',
          ],
          mode: 'contains',
          term: 'financ',
        },
        sort: [],
      },
    }, SYSTEM)

    const [query] = vi.mocked(roleRepository.findPage).mock.calls[0] ?? []

    expect(query).toMatchObject({
      filter: {
        audience: {
          operator: 'in',
          values: [
            'platform',
          ],
        },
      },
      search: {
        fields: [
          'name',
        ],
        term: 'financ',
      },
    })
  })

// turystack:if !localized_content
  it('matches the shipped roles whose words the client found the term in, by key', async () => {
    const roleRepository = fakeRepository<'iam_role'>({
      findPage: {
        data: [],
        meta: {
          total: 0,
        },
      },
    })
    const listRoles = new ListRolesUseCase(roleRepository)

    await listRoles.execute({
      actor,
      query: {
        pagination: {
          limit: 20,
          mode: 'page',
          page: 1,
        },
        search: {
          fields: [
            'name',
          ],
          mode: 'contains',
          term: 'opera',
        },
        search_key: {
          operator: 'in',
          values: [
            'operator',
          ],
        },
        sort: [],
      },
    }, SYSTEM)

    const [query] = vi.mocked(roleRepository.findPage).mock.calls[0] ?? []

    expect(query?.search).toEqual({
      fields: [
        'name',
      ],
      matchingValues: {
        key: [
          'operator',
        ],
      },
      mode: 'contains',
      term: 'opera',
    })
  })
// turystack:end
})

describe('ListRolesUseCase, on the database', () => {
  const actor: Actor = {
    permissions: [
      'backoffice:member.read',
      'backoffice:role.read',
    ],
    user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
  }

  const query: RoleListQuery = {
    pagination: {
      limit: 50,
      mode: 'page',
      page: 1,
    },
    sort: [
      {
        direction: 'asc',
        field: 'name',
      },
    ],
  }

  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      ListRolesUseCase,
      SeedIam,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let listRoles: ListRolesUseCase

  async function writtenRoles(names: string[]) {
    return database.repository('iam_role').insertMany(
      names.map((name) => ({
        audience: 'platform' as const,
        description: null,
        key: name.toLowerCase(),
        name,
      })),
      SYSTEM,
    )
  }

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    listRoles = database.get(ListRolesUseCase)
  })

  databaseTest('lists the team’s roles apart from the customers’', async () => {
    await writtenRoles([
      'Financeiro',
    ])

    async function keys(audience?: Role['audience']) {
      const page = await listRoles.execute({
        actor,
        query: {
          ...query,
          audience: audience && {
            operator: 'in',
            values: [
              audience,
            ],
          },
        },
      }, SYSTEM)

      return page.data.map((role) => role.key)
    }

    expect(await keys()).toEqual([
      'customer',
      'financeiro',
      'operator',
    ])
    expect(await keys('platform')).toEqual([
      'financeiro',
      'operator',
    ])
    expect(await keys('customer')).toEqual([
      'customer',
    ])
  })

  databaseTest('reads which written roles are in use: held by a member, or offered by a pending invitation', async () => {
    const [held, offered, withdrawn] = await writtenRoles([
      'Held',
      'Offered',
      'Withdrawn',
      'Free',
    ])
    const user = await database.repository('iam_user').insert({
      ...mockUserContacts('bia@acme.test'),
      locale: 'en',
      name: 'Bia Souza',
      time_zone: 'UTC',
    }, SYSTEM)

    await database.repository('iam_user_role').insert({
      audience: 'platform',
      role_id: held?.role_id ?? '',
      user_id: user.user_id,
    }, SYSTEM)

    for (const [role, status] of [
      [
        offered,
        'pending',
      ],
      [
        withdrawn,
        'revoked',
      ],
    ] as const) {
      await database.repository('iam_invitation').insert({
        ...mockInvitedContact(`${status}@acme.test`),
        expires_at: new Date('2100-01-01T00:00:00.000Z'),
        role_id: role?.role_id ?? '',
        status,
        token_hash: Invitation.hashToken(status),
        user_id: null,
      }, SYSTEM)
    }

    const page = await listRoles.execute({
      actor,
      query,
    }, SYSTEM)
    const deletable = Object.fromEntries(
      page.data.map((role) => [
        role.key,
        role.can.delete.reason,
      ]),
    )

    expect(deletable).toEqual({
      customer: 'iam.role_not_editable',
      free: null,
      held: 'iam.role_in_use',
      offered: 'iam.role_in_use',
      operator: 'iam.role_not_editable',
      withdrawn: null,
    })
  })

// turystack:if localized_content
  databaseTest('finds a shipped role and a written one by the words stored in the reader’s language', async () => {
// turystack:else
  databaseTest('finds a shipped role by the key the client resolved the term to, and a written one by its stored name', async () => {
// turystack:end
    await writtenRoles([
      'Financeiro',
      'Operações diárias',
    ])
    const search = {
      fields: [
        'name' as const,
      ],
      mode: 'contains' as const,
      term: 'opera',
    }

    const byStoredName = await listRoles.execute({
      actor,
      query: {
        ...query,
        search,
      },
    }, SYSTEM)
// turystack:if !localized_content
    const byKey = await listRoles.execute({
      actor,
      query: {
        ...query,
        search,
        search_key: {
          operator: 'in',
          values: [
            'customer',
          ],
        },
      },
    }, SYSTEM)
// turystack:end

    expect(byStoredName.data.map((role) => role.key).sort()).toEqual([
      'operator',
      'operações diárias',
    ])
// turystack:if !localized_content
    expect(byKey.data.map((role) => role.key).sort()).toEqual([
      'customer',
      'operator',
      'operações diárias',
    ])
// turystack:end
  })
})
