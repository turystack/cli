// turystack:file-if workspaces
import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { assert, describe, expect, it, vi } from 'vitest'
import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'
import type { Actor } from '@/support/iam.authority.js'
import { MEMBER_RELATIONS, mockMembership, type MembershipListQuery } from '@/entities/membership/index.js'
import { PERMISSION_KEYS } from '@/entities/permission/index.js'
import { ListMembershipsUseCase } from '@/use-cases/membership/list-memberships/index.js'
import { ContextModule } from '@turystack/nestjs-context'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { iamExceptions } from '@/support/iam.exceptions.js'
import { SeedIam } from '@/support/iam.seed.js'
import { iamTables } from '@/database.tables.js'
import { Role } from '@/entities/role/index.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { mockUserContacts } from '@/entities/user/index.js'
// turystack:if !email_required
import { mockPhoneOf } from '@/entities/user/index.js'
// turystack:end

const SYSTEM = {
  reader: systemReader(),
}


const ORGANIZATION_ID: PrefixedId<'org'> = 'org_00UTbS6uO030GzsnP45TGzmy'
const ANA: PrefixedId<'usr'> = 'usr_00UTbTGAj02vptbQdLyYx7M8'

const admin: Actor = {
  permissions: PERMISSION_KEYS.filter((key) => key.startsWith('console:')),
  user_id: 'usr_00UTbTGAj02vptbQdLyYx7Ob',
}

const organization = {
  kind: 'customer',
  name: 'Acme Viagens',
  organization_id: ORGANIZATION_ID,
  slug: 'acme-viagens',
}
const role: { key: string; name: string; role_id: PrefixedId<'rol'> } = {
  key: 'owner',
  name: 'Owner',
  role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
}

function listMemberships(methods: { findMany?: unknown; findPage?: unknown }) {
  const membershipRepository = fakeRepository<'iam_membership'>(methods)

  return {
    listMemberships: new ListMembershipsUseCase(membershipRepository),
    membershipRepository,
  }
}

describe('ListMembershipsUseCase', () => {
  it('pages the organization’s members, each described for the actor', async () => {
    const { listMemberships: list, membershipRepository } = listMemberships({
      findPage: {
        data: [
          Object.assign(mockMembership(), {
            organization: {
              memberships: [],
            },
            role: {
              ...role,
              organization_id: null,
              role_permissions: [],
            },
            user: {
// turystack:if email_required
              email: 'ana@acme.test',
// turystack:else
              phone: '+5511998877665',
// turystack:end
              name: 'Ana Ribeiro',
              user_id: ANA,
            },
            workspace: {
              name: 'Operações',
              workspace_id: 'wks_00UTbSSHa02u9JdR1lZSjsKO',
            },
          }),
        ],
        total: 1,
      },
    })

    const page = await list.execute({
      actor: admin,
      organization_id: ORGANIZATION_ID,
      query: {
        pagination: {
          limit: 20,
          mode: 'page',
          page: 1,
        },
        sort: [
          {
            direction: 'desc',
            field: 'created_at',
          },
        ],
      },
    }, SYSTEM)

    expect(membershipRepository.findPage).toHaveBeenCalledWith({ ...SYSTEM,
      filter: {
        role_id: undefined,
        status: undefined,
      },
      pagination: {
        limit: 20,
        mode: 'page',
        page: 1,
      },
      sort: [
        {
          direction: 'desc',
          field: 'created_at',
        },
      ],
      where: {
        organization_id: ORGANIZATION_ID,
      },
      with: MEMBER_RELATIONS,
    })
    expect(page).toMatchObject({
      data: [
        {
          role: {
            key: 'owner',
          },
          user: {
// turystack:if email_required
            email: 'ana@acme.test',
// turystack:else
            phone: '+5511998877665',
// turystack:end
          },
          workspace: {
            name: 'Operações',
          },
        },
      ],
      total: 1,
    })
  })

  it('lists a person’s memberships across organizations, oldest first, dropping any without its organization or role', async () => {
    const { listMemberships: list, membershipRepository } = listMemberships({
      findPage: {
        data: [
        Object.assign(mockMembership(), {
          organization,
          role,
          workspace: null,
        }),
        Object.assign(mockMembership(), {
          organization: null,
          role,
          workspace: null,
        }),
        Object.assign(mockMembership(), {
          organization,
          role: null,
          workspace: null,
        }),
      ],
      },
    })

    const listed = await list.execute({
      query: {
        pagination: {
          limit: 20,
          mode: 'page',
          page: 1,
        },
        sort: [
          {
            direction: 'asc',
            field: 'created_at',
          },
        ],
      },
      user_id: ANA,
    }, SYSTEM)

    const query = readQuery(
      vi.mocked(membershipRepository.findPage).mock.calls[0]?.[0],
    )

    expect(listed).toEqual({
      data: [
        {
          created_at: mockMembership().created_at,
          membership_id: mockMembership().membership_id,
          organization,
          role,
          status: 'active',
          workspace: null,
        },
      ],
    })
    expect(query.where).toEqual({
      and: [
        {
          eq: [
            'user_id',
            ANA,
          ],
        },
        {
          some: [
            'organization',
          ],
        },
        {
          some: [
            'role',
          ],
        },
      ],
    })
    expect(
      vi.mocked(membershipRepository.findPage).mock.calls[0]?.[0].sort,
    ).toEqual([
      {
        direction: 'asc',
        field: 'created_at',
      },
    ])
  })

  it('searches the members by the person, in every mode, and filters by status and role', async () => {
    const { listMemberships: list, membershipRepository } = listMemberships({
      findPage: {
        data: [],
        meta: {
          total: 0,
        },
      },
    })

    for (const mode of [
      'contains',
      'starts_with',
      'exact',
    ] as const) {
      await list.execute({
        actor: admin,
        organization_id: ORGANIZATION_ID,
        query: {
          pagination: {
            limit: 10,
            mode: 'page',
            page: 1,
          },
          role_id: {
            operator: 'in',
            values: [
              role.role_id,
            ],
          },
          search: {
            fields: [
              'name',
// turystack:if email_required
              'email',
// turystack:else
              'phone',
// turystack:end
            ],
            mode,
            term: '50%_ana',
          },
          sort: [],
          status: {
            operator: 'in',
            values: [
              'suspended',
            ],
          },
        },
      }, SYSTEM)
    }

    const calls = vi.mocked(membershipRepository.findPage).mock.calls
    expect(calls[0]?.[0]).toMatchObject({
      filter: {
        role_id: {
          values: [
            role.role_id,
          ],
        },
        status: {
          values: [
            'suspended',
          ],
        },
      },
    })
    expect(calls.map(([options]) => readQuery(options).where)).toEqual(
      [
        'contains',
        'starts_with',
        'exact',
      ].map((mode) => ({
        and: [
          {
            eq: [
              'organization_id',
              ORGANIZATION_ID,
            ],
          },
          {
            some: [
              'user',
              {
                searchCondition: {
                  fields: [
                    'user.name',
// turystack:if email_required
                    'user.email',
// turystack:else
                    'user.phone',
// turystack:end
                  ],
                  mode,
                  term: '50%_ana',
                },
              },
              {
                withDeleted: true,
              },
            ],
          },
        ],
      })),
    )
  })
})

describe('ListMembershipsUseCase, on the database', () => {
  const OWNER_KEYS = Role.grantedKeys(
    PERMISSION_KEYS.filter((key) => key.startsWith('console:')),
  )

  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      ListMembershipsUseCase,
      SeedIam,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let listMemberships: ListMembershipsUseCase

  async function shippedRole(key: string) {
    const role = await database.repository('iam_role').findFirst({ ...SYSTEM,
      where: (fields, { and, eq, isNull }) =>
        and(eq(fields.key, key), isNull(fields.organization_id)),
    })

    assert(role, `no shipped role ${key}`)

        return role.role_id
  }

  async function organization(slug: string) {
    return database.repository('iam_organization').insert({
      kind: 'customer',
      name: slug.toUpperCase(),
      slug,
      status: 'active',
      workspace_mode: 'multi',
    }, SYSTEM)
  }


  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    listMemberships = database.get(ListMembershipsUseCase)
  })

  databaseTest('pages only the organization’s members, oldest first, with their relations and verdicts', async () => {
    const acme = await organization('acme')
    const globex = await organization('globex')
    const workspace = await database.repository('iam_workspace').insert({
      is_default: false,
      name: 'Operações',
      organization_id: acme.organization_id,
      slug: 'operacoes',
    }, SYSTEM)
    const ana = await database.repository('iam_user').insert({
      ...mockUserContacts('ana@acme.test'),
      name: 'Ana Ribeiro',
    }, SYSTEM)
    const bia = await database.repository('iam_user').insert({
      ...mockUserContacts('bia@acme.test'),
      name: 'Bia Souza',
    }, SYSTEM)

    await database.repository('iam_membership').insert({
      created_at: new Date('2026-09-01T00:00:00.000Z'),
      organization_id: acme.organization_id,
      role_id: await shippedRole('owner'),
      status: 'active',
      user_id: ana.user_id,
      workspace_id: null,
    }, SYSTEM)
    await database.repository('iam_membership').insert({
      created_at: new Date('2026-09-02T00:00:00.000Z'),
      organization_id: acme.organization_id,
      role_id: await shippedRole('member'),
      status: 'active',
      user_id: bia.user_id,
      workspace_id: workspace.workspace_id,
    }, SYSTEM)
    await database.repository('iam_membership').insert({
      organization_id: globex.organization_id,
      role_id: await shippedRole('owner'),
      status: 'active',
      user_id: bia.user_id,
      workspace_id: null,
    }, SYSTEM)

    const page = await listMemberships.execute({
      actor: {
        permissions: OWNER_KEYS,
        user_id: bia.user_id,
      },
      organization_id: acme.organization_id,
      query: {
        pagination: {
          limit: 10,
          mode: 'page',
          page: 1,
        },
        sort: [
          {
            direction: 'asc',
            field: 'created_at',
          },
        ],
      },
    }, SYSTEM)

    expect(page.data).toEqual([
      expect.objectContaining({
        can: {
          change_role: {
            allowed: false,
            reason: iamExceptions.lastOwner.code,
          },
          delete: {
            allowed: false,
            reason: iamExceptions.lastOwner.code,
          },
        },
        role: expect.objectContaining({
          key: 'owner',
        }),
        user: expect.objectContaining({
          name: 'Ana Ribeiro',
        }),
        workspace: null,
      }),
      expect.objectContaining({
        role: expect.objectContaining({
          key: 'member',
        }),
        user: expect.objectContaining({
          name: 'Bia Souza',
        }),
        workspace: {
          name: 'Operações',
          workspace_id: workspace.workspace_id,
        },
      }),
    ])
  })

  databaseTest('finds members by the person’s name or contact, and filters them by status and role', async () => {
    const acme = await organization('acme')
    const ana = await database.repository('iam_user').insert({
      ...mockUserContacts('ana@acme.test'),
      name: 'Ana Ribeiro',
    }, SYSTEM)
    const bia = await database.repository('iam_user').insert({
      ...mockUserContacts('bia@acme.test'),
      name: 'Bia Souza',
    }, SYSTEM)
    const owner = await shippedRole('owner')
    const member = await shippedRole('member')

    await database.repository('iam_membership').insert({
      organization_id: acme.organization_id,
      role_id: owner,
      status: 'active',
      user_id: ana.user_id,
      workspace_id: null,
    }, SYSTEM)
    await database.repository('iam_membership').insert({
      organization_id: acme.organization_id,
      role_id: member,
      status: 'suspended',
      user_id: bia.user_id,
      workspace_id: null,
    }, SYSTEM)

    const names = async (query: Partial<MembershipListQuery>) => {
      const page = await listMemberships.execute({
        actor: {
          permissions: OWNER_KEYS,
          user_id: ana.user_id,
        },
        organization_id: acme.organization_id,
        query: {
          pagination: {
            limit: 10,
            mode: 'page',
            page: 1,
          },
          sort: [
            {
              direction: 'asc',
              field: 'created_at',
            },
          ],
          ...query,
        },
      }, SYSTEM)

      return page.data.map((entry) => entry.user.name)
    }

    expect(
      await names({
        search: {
          fields: [
            'name',
// turystack:if email_required
            'email',
// turystack:else
            'phone',
// turystack:end
          ],
          mode: 'contains',
          term: 'souza',
        },
      }),
    ).toEqual([
      'Bia Souza',
    ])
    expect(
      await names({
        search: {
          fields: [
// turystack:if email_required
            'email',
// turystack:else
            'phone',
// turystack:end
          ],
          mode: 'starts_with',
// turystack:if email_required
          term: 'BIA@',
// turystack:else
          term: mockPhoneOf('bia@acme.test'),
// turystack:end
        },
      }),
    ).toEqual([
      'Bia Souza',
    ])
    expect(
      await names({
        search: {
          fields: [
            'name',
          ],
          mode: 'contains',
          term: '%',
        },
      }),
    ).toEqual([])

    // Whoever was removed keeps the membership listed, and is still found by it.
    await database.repository('iam_user').softDeleteById(bia.user_id, SYSTEM)
    expect(
      await names({
        search: {
          fields: [
            'name',
          ],
          mode: 'exact',
          term: 'bia souza',
        },
      }),
    ).toEqual([
      'Bia Souza',
    ])
    expect(
      await names({
        status: {
          operator: 'in',
          values: [
            'active',
          ],
        },
      }),
    ).toEqual([
      'Ana Ribeiro',
    ])
    expect(
      await names({
        role_id: {
          operator: 'in',
          values: [
            member,
          ],
        },
      }),
    ).toEqual([
      'Bia Souza',
    ])
  })

  databaseTest('finds a member with or without the accent of the name', async () => {
    const acme = await organization('acme')
    const joao = await database.repository('iam_user').insert({
      ...mockUserContacts('joao@acme.test'),
      name: 'João Lima',
    }, SYSTEM)

    await database.repository('iam_membership').insert({
      organization_id: acme.organization_id,
      role_id: await shippedRole('owner'),
      status: 'active',
      user_id: joao.user_id,
      workspace_id: null,
    }, SYSTEM)

    for (const term of [
      'joao',
      'JOÃO',
    ]) {
      const page = await listMemberships.execute({
        actor: {
          permissions: OWNER_KEYS,
          user_id: joao.user_id,
        },
        organization_id: acme.organization_id,
        query: {
          pagination: {
            limit: 10,
            mode: 'page',
            page: 1,
          },
          search: {
            fields: [
              'name',
            ],
            mode: 'contains',
            term,
          },
          sort: [],
        },
      }, SYSTEM)

      expect(page.data).toHaveLength(1)
    }
  })

  databaseTest('lists a person’s memberships across organizations with each organization, role and workspace', async () => {
    const acme = await organization('acme')
    const globex = await organization('globex')
    const bia = await database.repository('iam_user').insert({
      ...mockUserContacts('bia@acme.test'),
      name: 'Bia Souza',
    }, SYSTEM)

    await database.repository('iam_membership').insert({
      created_at: new Date('2026-09-02T00:00:00.000Z'),
      organization_id: globex.organization_id,
      role_id: await shippedRole('owner'),
      status: 'active',
      user_id: bia.user_id,
      workspace_id: null,
    }, SYSTEM)
    await database.repository('iam_membership').insert({
      created_at: new Date('2026-09-01T00:00:00.000Z'),
      organization_id: acme.organization_id,
      role_id: await shippedRole('member'),
      status: 'suspended',
      user_id: bia.user_id,
      workspace_id: null,
    }, SYSTEM)

    const listed = await listMemberships.execute({
      query: {
        pagination: {
          limit: 20,
          mode: 'page',
          page: 1,
        },
        sort: [
          {
            direction: 'asc',
            field: 'created_at',
          },
        ],
      },
      user_id: bia.user_id,
    }, SYSTEM)

    expect(listed.data).toEqual([
      expect.objectContaining({
        organization: {
          kind: 'customer',
          name: 'ACME',
          organization_id: acme.organization_id,
          slug: 'acme',
        },
        role: expect.objectContaining({
          key: 'member',
        }),
        status: 'suspended',
        workspace: null,
      }),
      expect.objectContaining({
        organization: expect.objectContaining({
          slug: 'globex',
        }),
        role: expect.objectContaining({
          key: 'owner',
        }),
        status: 'active',
      }),
    ])
  })
})
