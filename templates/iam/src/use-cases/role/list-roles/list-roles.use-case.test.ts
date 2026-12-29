import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { describe, expect, it, vi } from 'vitest'
import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'
import type { Actor } from '@/support/iam.authority.js'
import { mockRole, type RoleListQuery } from '@/entities/role/index.js'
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


const ORGANIZATION_ID: PrefixedId<'org'> = 'org_00UTbS6uO030GzsnP45TGzmy'

const actor: Actor = {
  permissions: [
    'console:member.read',
    'console:role.read',
  ],
  user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
}

describe('ListRolesUseCase', () => {
  it('pages the shipped roles and the organization’s own, each with what the actor may do to it', async () => {
    const shipped = Object.assign(mockRole(), {
      invitations: [],
      memberships: [
        {
          membership_id: 'mbr_00UTbSdqC02wF1qAH06PRpRo',
        },
      ],
      role_permissions: [],
    })
    const own = Object.assign(
      mockRole({
        key: 'equipe-financeira',
        kind: 'organization',
        name: 'Equipe Financeira',
        organization_id: ORGANIZATION_ID,
        role_id: 'rol_00UTbRnXx02ycDK28bqmNXV2',
      }),
      {
        invitations: [
          {
            status: 'pending',
          },
        ],
        memberships: [],
        role_permissions: [
          {
            permission: {
              key: 'console:member.read',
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
      organization_id: ORGANIZATION_ID,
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
    expect(readQuery(query).where).toEqual({
      or: [
        {
          and: [
            {
              isNull: 'organization_id',
            },
            {
              eq: [
                'kind',
                'environment',
              ],
            },
          ],
        },
        {
          eq: [
            'organization_id',
            ORGANIZATION_ID,
          ],
        },
      ],
    })
    expect(query?.with).toMatchObject({
      invitations: {
        columns: {
          status: true,
        },
      },
      memberships: {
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
        key: 'owner',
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
          'console:member.read',
        ],
      }),
    ])
  })
  it('narrows to one kind and to the term typed, searched in the name column', async () => {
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
      organization_id: ORGANIZATION_ID,
      query: {
        kind: {
          operator: 'in',
          values: [
            'organization',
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
        kind: {
          operator: 'in',
          values: [
            'organization',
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
      organization_id: ORGANIZATION_ID,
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
          term: 'propri',
        },
        search_key: {
          operator: 'in',
          values: [
            'owner',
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
          'owner',
        ],
      },
      mode: 'contains',
      term: 'propri',
    })
  })
// turystack:end
})

describe('ListRolesUseCase, on the database', () => {
  const actor: Actor = {
    permissions: [
      'console:member.read',
      'console:role.read',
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

  async function organizationWithRoles(slug: string, names: string[]) {
    const organization = await database.repository('iam_organization').insert({
      kind: 'customer',
      name: `Acme ${slug}`,
      slug,
    }, SYSTEM)
    const roles = []

    for (const name of names) {
      roles.push(
        await database.repository('iam_role').insert({
          description: null,
          key: name.toLowerCase(),
          kind: 'organization',
          name,
          organization_id: organization.organization_id,
        }, SYSTEM),
      )
    }

    return {
      organization,
      roles,
    }
  }


  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    listRoles = database.get(ListRolesUseCase)
  })

  databaseTest('lists the shipped roles and the organization’s own, never the platform’s or another organization’s', async () => {
    const { organization } = await organizationWithRoles('acme-a', [
      'Financeiro',
    ])

    await organizationWithRoles('acme-b', [
      'Vendas',
    ])

    const page = await listRoles.execute({
      actor,
      organization_id: organization.organization_id,
      query,
    }, SYSTEM)

    expect(page.data.map((role) => role.key)).toEqual([
      'admin',
      'financeiro',
      'member',
      'owner',
    ])
    expect(page.meta).toMatchObject({
      total_items: 4,
    })
  })

  databaseTest('reads which own roles are in use: held by a member, or offered by a pending invitation', async () => {
    const {
      organization,
      roles: [held, offered, withdrawn],
    } = await organizationWithRoles('acme-a', [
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

    await database.repository('iam_membership').insert({
      organization_id: organization.organization_id,
      role_id: held?.role_id ?? '',
      status: 'active',
      user_id: user.user_id,
// turystack:if workspaces
      workspace_id: null,
// turystack:end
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
        organization_id: organization.organization_id,
        role_id: role?.role_id ?? '',
        status,
        token_hash: Invitation.hashToken(status),
        user_id: null,
// turystack:if workspaces
        workspace_id: null,
// turystack:end
      }, SYSTEM)
    }

    const page = await listRoles.execute({
      actor,
      organization_id: organization.organization_id,
      query,
    }, SYSTEM)
    const deletable = Object.fromEntries(
      page.data.map((role) => [
        role.key,
        role.can.delete.reason,
      ]),
    )

    expect(deletable).toEqual({
      admin: 'iam.role_not_editable',
      free: null,
      held: 'iam.role_in_use',
      member: 'iam.role_not_editable',
      offered: 'iam.role_in_use',
      owner: 'iam.role_not_editable',
      withdrawn: null,
    })
  })

// turystack:if localized_content
  databaseTest('finds a shipped role and an own one by the words stored in the reader’s language', async () => {
// turystack:else
  databaseTest('finds a shipped role by the key the client resolved the term to, and an own role by its stored name', async () => {
// turystack:end
    const { organization } = await organizationWithRoles('acme-a', [
      'Financeiro',
      'Proprietários da conta',
    ])
    const search = {
      fields: [
        'name' as const,
      ],
      mode: 'contains' as const,
      term: 'propri',
    }

    const byStoredName = await listRoles.execute({
      actor,
      organization_id: organization.organization_id,
      query: {
        ...query,
        search,
      },
    }, SYSTEM)
// turystack:if !localized_content
    const byKey = await listRoles.execute({
      actor,
      organization_id: organization.organization_id,
      query: {
        ...query,
        search,
        search_key: {
          operator: 'in',
          values: [
            'owner',
          ],
        },
      },
    }, SYSTEM)
// turystack:end

    expect(byStoredName.data.map((role) => role.key)).toEqual([
// turystack:if localized_content
      'owner',
// turystack:end
      'proprietários da conta',
    ])
// turystack:if !localized_content
    expect(byKey.data.map((role) => role.key)).toEqual([
      'owner',
      'proprietários da conta',
    ])
// turystack:end
  })
})

describe('ListRolesUseCase, for the platform, on the database', () => {
  const operator: Actor = {
    permissions: [
      'backoffice:role.read',
    ],
    user_id: 'usr_00UTbTGAj02vptbQdLyYx7M9',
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

  function query(kinds: RoleListQuery['kind'], organizations?: PrefixedId<'org'>[]): RoleListQuery {
    return {
      kind: kinds,
      organization_id:
        organizations === undefined
          ? undefined
          : {
              operator: 'in',
              values: organizations,
            },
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
  }

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    listRoles = database.get(ListRolesUseCase)
  })

  databaseTest('lists the team’s roles apart from the customers’, every customer’s exclusive role with its organization, the shipped ones closed', async () => {
    const acme = await database.repository('iam_organization').insert({
      kind: 'customer',
      name: 'Acme',
      slug: 'acme',
    }, SYSTEM)
    const globex = await database.repository('iam_organization').insert({
      kind: 'customer',
      name: 'Globex',
      slug: 'globex',
    }, SYSTEM)

    await database.repository('iam_role').insert({
      description: null,
      key: 'financeiro',
      kind: 'organization',
      name: 'Financeiro',
      organization_id: acme.organization_id,
    }, SYSTEM)
    await database.repository('iam_role').insert({
      description: null,
      key: 'vendas',
      kind: 'organization',
      name: 'Vendas',
      organization_id: globex.organization_id,
    }, SYSTEM)
    await database.repository('iam_role').insert({
      description: null,
      key: 'atendimento',
      kind: 'environment',
      name: 'Atendimento',
      organization_id: null,
    }, SYSTEM)

    const team = await listRoles.execute({
      actor: operator,
      query: query({
        operator: 'in',
        values: [
          'platform',
        ],
      }),
    }, SYSTEM)
    const customers = await listRoles.execute({
      actor: operator,
      query: query({
        operator: 'in',
        values: [
          'environment',
          'organization',
        ],
      }),
    }, SYSTEM)
    const ofAcme = await listRoles.execute({
      actor: operator,
      query: query(
        {
          operator: 'in',
          values: [
            'organization',
          ],
        },
        [
          acme.organization_id,
        ],
      ),
    }, SYSTEM)

    expect(team.data.map((role) => role.key)).toEqual([
      'operator',
    ])
    expect(team.data[0]?.can.update.allowed).toBe(false)
// turystack:if localized_content
    expect(customers.data.map((role) => role.key).sort()).toEqual([
      'admin',
      'atendimento',
      'financeiro',
      'member',
      'owner',
      'vendas',
    ])
// turystack:else
    expect(customers.data.map((role) => role.name)).toEqual([
      'Admin',
      'Atendimento',
      'Financeiro',
      'Member',
      'Owner',
      'Vendas',
    ])
// turystack:end
    expect(
      customers.data.find((role) => role.key === 'atendimento'),
    ).toMatchObject({
      can: {
        update: {
          allowed: true,
        },
      },
      organization: null,
    })
    expect(ofAcme.data).toEqual([
      expect.objectContaining({
        key: 'financeiro',
        organization: {
          name: 'Acme',
          organization_id: acme.organization_id,
        },
      }),
    ])
  })
})
