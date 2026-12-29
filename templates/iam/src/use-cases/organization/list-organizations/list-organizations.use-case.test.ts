// turystack:file-if workspaces
import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { assert, describe, expect, it, vi } from 'vitest'
import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'
import { mockMembership } from '@/entities/membership/index.js'
import { mockOrganization } from '@/entities/organization/index.js'
import { ListOrganizationsUseCase } from '@/use-cases/organization/list-organizations/index.js'
import { ContextModule } from '@turystack/nestjs-context'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { SeedIam } from '@/support/iam.seed.js'
import { iamTables } from '@/database.tables.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { mockUserContacts } from '@/entities/user/index.js'

const SYSTEM = {
  reader: systemReader(),
}


const QUERY = {
  pagination: {
    limit: 20,
    mode: 'page' as const,
    page: 1,
  },
  sort: [
    {
      direction: 'asc' as const,
      field: 'name' as const,
    },
  ],
}

const ANA: PrefixedId<'usr'> = 'usr_00UTbTGAj02vptbQdLyYx7M8'
const ACME: PrefixedId<'org'> = 'org_00UTbS6uO030GzsnP45TGzmy'
const GLOBEX: PrefixedId<'org'> = 'org_00UTbS6uO030GzsnP45TGzmz'
const INITECH: PrefixedId<'org'> = 'org_00UTbS6uO030GzsnP45TGzn0'

const owner = {
  key: 'owner',
  name: 'Owner',
  role_id: 'rol_roleOwner000000000000000',
}
const member = {
  key: 'member',
  name: 'Member',
  role_id: 'rol_roleMember00000000000000',
}

function held(
  overrides: Parameters<typeof mockMembership>[0],
  role: typeof owner | null,
) {
  return Object.assign(mockMembership(overrides), {
    role,
  })
}

function listOrganizations(found: unknown = []) {
  const organizationRepository = fakeRepository<'iam_organization'>({
    findPage: {
      data: found,
    },
  })

  return {
    listOrganizations: new ListOrganizationsUseCase(organizationRepository),
    organizationRepository,
  }
}

describe('ListOrganizationsUseCase', () => {
  it('answers no organizations for a client that serves none', async () => {
    const { listOrganizations: list, organizationRepository } =
      listOrganizations()

    await expect(
      list.execute({
        kind: null,
        member_id: ANA,
        query: QUERY,
      }, SYSTEM),
    ).resolves.toEqual({
      data: [],
    })
    expect(
      readQuery(
        vi.mocked(organizationRepository.findPage).mock.calls[0]?.[0],
      ).where,
    ).toEqual({
      never: true,
    })
  })

  it('lists each organization once, through its broadest membership, in the order read, marking the current one', async () => {
    const { listOrganizations: list } = listOrganizations([
      Object.assign(mockOrganization(), {
        memberships: [
          held(
            {
              created_at: new Date('2026-09-01T00:00:00.000Z'),
              workspace_id: 'wks_acme00000000000000000000',
            },
            member,
          ),
        ],
      }),
      Object.assign(
        mockOrganization({
          name: 'Globex',
          organization_id: GLOBEX,
          slug: 'globex',
        }),
        {
          memberships: [
            held(
              {
                created_at: new Date('2026-09-03T00:00:00.000Z'),
                organization_id: GLOBEX,
                workspace_id: 'wks_globex000000000000000000',
              },
              member,
            ),
            held(
              {
                created_at: new Date('2026-09-04T00:00:00.000Z'),
                organization_id: GLOBEX,
              },
              owner,
            ),
          ],
        },
      ),
      Object.assign(
        mockOrganization({
          organization_id: INITECH,
          slug: 'initech',
        }),
        {
          memberships: [],
        },
      ),
      Object.assign(
        mockOrganization({
          organization_id: 'org_00UTbS6uO030GzsnP45TGzn1',
          slug: 'roleless',
        }),
        {
          memberships: [
            held({}, null),
          ],
        },
      ),
    ])

    const listed = await list.execute({
      current_organization_id: GLOBEX,
      kind: 'customer',
      member_id: ANA,
      query: QUERY,
    }, SYSTEM)

    expect(listed.data).toEqual([
      {
        current: false,
        name: 'Acme Viagens',
        organization_id: ACME,
        role: member,
        slug: 'acme-viagens',
        workspace_mode: 'single',
      },
      {
        current: true,
        name: 'Globex',
        organization_id: GLOBEX,
        role: owner,
        slug: 'globex',
        workspace_mode: 'single',
      },
    ])
  })

  it('reads active organizations of the kind where the person holds an active membership', async () => {
    const { listOrganizations: list, organizationRepository } =
      listOrganizations()

    await list.execute({
      kind: 'platform',
      member_id: ANA,
      query: QUERY,
    }, SYSTEM)

    const [query] =
      vi.mocked(organizationRepository.findPage).mock.calls[0] ?? []
    const { where } = readQuery(query)
    const memberships = readQuery(query?.with?.memberships)

    expect(where).toEqual({
      and: [
        {
          eq: [
            'kind',
            'platform',
          ],
        },
        {
          eq: [
            'status',
            'active',
          ],
        },
        {
          some: [
            'memberships',
            {
              and: [
                {
                  eq: [
                    'memberships.user_id',
                    ANA,
                  ],
                },
                {
                  eq: [
                    'memberships.status',
                    'active',
                  ],
                },
                {
                  some: [
                    'memberships.role',
                  ],
                },
              ],
            },
          ],
        },
      ],
    })
    expect(memberships.where).toEqual({
      and: [
        {
          eq: [
            'user_id',
            ANA,
          ],
        },
        {
          eq: [
            'status',
            'active',
          ],
        },
      ],
    })
    expect(memberships.orderBy).toEqual({
      asc: 'created_at',
    })
  })

  it('pages every organization for the platform, on the columns the query names', async () => {
    const { listOrganizations: list, organizationRepository } =
      listOrganizations()
    const kind = {
      operator: 'in' as const,
      values: [
        'customer' as const,
      ],
    }

    await list.execute({
      query: {
        kind,
        pagination: {
          limit: 20,
          mode: 'page',
          page: 1,
        },
        search: {
          fields: [
            'name',
            'slug',
          ],
          mode: 'contains',
          term: 'acme',
        },
        sort: [
          {
            direction: 'desc',
            field: 'created_at',
          },
        ],
      },
    }, SYSTEM)

    expect(organizationRepository.findPage).toHaveBeenCalledWith({ ...SYSTEM,
      filter: {
        kind,
        status: undefined,
      },
      pagination: {
        limit: 20,
        mode: 'page',
        page: 1,
      },
      search: {
        fields: [
          'name',
          'slug',
        ],
        mode: 'contains',
        term: 'acme',
      },
      sort: [
        {
          direction: 'desc',
          field: 'created_at',
        },
      ],
    })
  })

  it('pages without a search when the query has none', async () => {
    const { listOrganizations: list, organizationRepository } =
      listOrganizations()

    await list.execute({
      query: {
        pagination: {
          limit: 20,
          mode: 'page',
          page: 1,
        },
        sort: [],
      },
    }, SYSTEM)

    expect(
      vi.mocked(organizationRepository.findPage).mock.calls[0]?.[0],
    ).toMatchObject({
      search: undefined,
      sort: [],
    })
  })
})

describe('ListOrganizationsUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      ListOrganizationsUseCase,
      SeedIam,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let listOrganizations: ListOrganizationsUseCase

  async function shippedRole(key: string) {
    const role = await database.repository('iam_role').findFirst({ ...SYSTEM,
      where: (fields, { and, eq, isNull }) =>
        and(eq(fields.key, key), isNull(fields.organization_id)),
    })

    assert(role, `no shipped role ${key}`)

        return role.role_id
  }

  async function organization(
    slug: string,
    overrides: {
      kind?: 'customer' | 'platform'
      status?: 'active' | 'suspended'
    } = {},
  ) {
    const created = await database.repository('iam_organization').insert({
      kind: overrides.kind ?? 'customer',
      name: slug.toUpperCase(),
      slug,
      status: overrides.status ?? 'active',
      workspace_mode: 'multi',
    }, SYSTEM)
    const workspace = await database.repository('iam_workspace').insert({
      is_default: true,
      name: slug,
      organization_id: created.organization_id,
      slug: 'default',
    }, SYSTEM)

    return {
      organization_id: created.organization_id,
      workspace_id: workspace.workspace_id,
    }
  }

  async function join(
    userId: PrefixedId<'usr'>,
    organizationId: PrefixedId<'org'>,
    input: {
      created_at: string
      role: string
      status?: 'active' | 'suspended'
      workspace_id?: PrefixedId<'wks'> | null
    },
  ) {
const { status = 'active' } = input
const workspaceId = input.workspace_id === undefined ? null : input.workspace_id

    return database.repository('iam_membership').insert({
      created_at: new Date(input.created_at),
      organization_id: organizationId,
      role_id: await shippedRole(input.role),
      status,
      user_id: userId,
      workspace_id: workspaceId,
    }, SYSTEM)
  }


  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    listOrganizations = database.get(ListOrganizationsUseCase)
  })

  databaseTest('lists only the active organizations of the kind where the person holds an active membership, through the broadest one', async () => {
    const ana = await database.repository('iam_user').insert({
      ...mockUserContacts('ana@acme.test'),
      name: 'Ana Ribeiro',
    }, SYSTEM)
    const bia = await database.repository('iam_user').insert({
      ...mockUserContacts('bia@acme.test'),
      name: 'Bia Souza',
    }, SYSTEM)
    const acme = await organization('acme')
    const globex = await organization('globex')
    const initech = await organization('initech')
    const umbrella = await organization('umbrella', {
      status: 'suspended',
    })
    const hooli = await organization('hooli')
    const biaOnly = await organization('bia-only')

    await join(ana.user_id, globex.organization_id, {
      created_at: '2026-09-01T00:00:00.000Z',
      role: 'member',
      workspace_id: globex.workspace_id,
    })
    await join(ana.user_id, globex.organization_id, {
      created_at: '2026-09-02T00:00:00.000Z',
      role: 'admin',
    })
    await join(ana.user_id, acme.organization_id, {
      created_at: '2026-09-03T00:00:00.000Z',
      role: 'owner',
    })
    await join(ana.user_id, initech.organization_id, {
      created_at: '2026-09-04T00:00:00.000Z',
      role: 'owner',
      status: 'suspended',
    })
    await join(ana.user_id, umbrella.organization_id, {
      created_at: '2026-09-05T00:00:00.000Z',
      role: 'owner',
    })
    const left = await join(ana.user_id, hooli.organization_id, {
      created_at: '2026-09-06T00:00:00.000Z',
      role: 'owner',
    })
    await database.repository('iam_membership').softDeleteById(left.membership_id, SYSTEM)
    await join(bia.user_id, biaOnly.organization_id, {
      created_at: '2026-09-07T00:00:00.000Z',
      role: 'owner',
    })

    const listed = await listOrganizations.execute({
      current_organization_id: acme.organization_id,
      kind: 'customer',
      member_id: ana.user_id,
      query: QUERY,
    }, SYSTEM)

    expect(listed.data).toEqual([
      expect.objectContaining({
        current: true,
        organization_id: acme.organization_id,
        role: expect.objectContaining({
          key: 'owner',
        }),
        slug: 'acme',
      }),
      expect.objectContaining({
        current: false,
        organization_id: globex.organization_id,
        role: expect.objectContaining({
          key: 'admin',
        }),
        slug: 'globex',
        workspace_mode: 'multi',
      }),
    ])
  })

  databaseTest('pages the organizations of the person, counting only theirs, and finds one by its slug', async () => {
    const ana = await database.repository('iam_user').insert({
      ...mockUserContacts('ana@acme.test'),
      name: 'Ana Ribeiro',
    }, SYSTEM)

    await organization('umbrella')

    for (const slug of [
      'acme',
      'globex',
      'initech',
    ]) {
      const organizationScene = await organization(slug)

      await join(ana.user_id, organizationScene.organization_id, {
        created_at: '2026-09-01T00:00:00.000Z',
        role: 'member',
      })
    }

    const second = await listOrganizations.execute({
      kind: 'customer',
      member_id: ana.user_id,
      query: {
        ...QUERY,
        pagination: {
          limit: 2,
          mode: 'page',
          page: 2,
        },
      },
    }, SYSTEM)
    const found = await listOrganizations.execute({
      kind: 'customer',
      member_id: ana.user_id,
      query: {
        ...QUERY,
        search: {
          fields: [
            'name',
            'slug',
          ],
          mode: 'contains',
          term: 'glob',
        },
      },
    }, SYSTEM)

    expect(second.data.map((listed) => listed.slug)).toEqual([
      'initech',
    ])
    expect(second.meta).toMatchObject({
      total_items: 3,
      total_pages: 2,
    })
    expect(found.data.map((listed) => listed.slug)).toEqual([
      'globex',
    ])
  })

  databaseTest('lists the platform organization only for a client that serves the platform', async () => {
    const ana = await database.repository('iam_user').insert({
      ...mockUserContacts('ana@acme.test'),
      name: 'Ana Ribeiro',
    }, SYSTEM)
    const platform = await database.repository('iam_organization').findFirstOrThrow(
      { ...SYSTEM,
        where: (fields, { eq }) => eq(fields.slug, 'platform'),
      },
      () => new Error('the seed writes the platform organization'),
    )

    await join(ana.user_id, platform.organization_id, {
      created_at: '2026-09-01T00:00:00.000Z',
      role: 'operator',
    })

    const customer = await listOrganizations.execute({
      kind: 'customer',
      member_id: ana.user_id,
      query: QUERY,
    }, SYSTEM)
    const operators = await listOrganizations.execute({
      kind: 'platform',
      member_id: ana.user_id,
      query: QUERY,
    }, SYSTEM)

    expect(customer.data).toEqual([])
    expect(operators.data).toEqual([
      expect.objectContaining({
        current: false,
        organization_id: platform.organization_id,
        role: expect.objectContaining({
          key: 'operator',
        }),
      }),
    ])
  })

  databaseTest('pages every organization for the platform operators, filtered and searched', async () => {
    await organization('acme')
    await organization('acme-sul', {
      status: 'suspended',
    })
    await organization('globex')

    const page = await listOrganizations.execute({
      query: {
        kind: {
          operator: 'in',
          values: [
            'customer',
          ],
        },
        pagination: {
          limit: 10,
          mode: 'page',
          page: 1,
        },
        search: {
          fields: [
            'slug',
          ],
          mode: 'starts_with',
          term: 'acme',
        },
        sort: [
          {
            direction: 'asc',
            field: 'name',
          },
        ],
        status: {
          operator: 'in',
          values: [
            'active',
          ],
        },
      },
    }, SYSTEM)

    expect(page.data.map((found) => found.slug)).toEqual([
      'acme',
    ])
  })
})
