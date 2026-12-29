import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ContextModule } from '@turystack/nestjs-context'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { iamTables } from '@/database.tables.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'

// turystack:if email
import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'
// turystack:else
import { fakeRepository } from '@turystack/nestjs-database/testing'
// turystack:end

import { SeedIam } from '@/support/iam.seed.js'

import { PLATFORM_ORGANIZATION_SLUG } from '@/entities/organization/index.js'
import { mockUser, type UserListQuery } from '@/entities/user/index.js'
import { ListUsersUseCase } from '@/use-cases/user/list-users/index.js'
import { mockUserContacts } from '@/entities/user/index.js'

const SYSTEM = {
  reader: systemReader(),
}


const PAGE = {
  limit: 20,
  mode: 'page',
  page: 1,
} as const

function listUsers() {
  const ana = Object.assign(mockUser(), {
    memberships: [
      {
        membership_id: 'mbr_00UTbSdqC02wF1qAH06PRpRo',
        organization: {
          kind: 'customer',
          name: 'Acme Viagens',
          organization_id: 'org_00UTbS6uO030GzsnP45TGzmy',
        },
        role: {
          key: 'owner',
          name: 'Owner',
          role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
        },
      },
      {
        membership_id: 'mbr_00UTbSdqC02wF1qAH06PRpRp',
        organization: {
          kind: 'platform',
          name: 'Platform',
          organization_id: 'org_00UTbS2qH02dwHTRTFRxWM8e',
        },
        role: {
          key: 'operator',
          name: 'Operator',
          role_id: 'rol_00UTbRnXx02ycDK28bqmNXUn',
        },
      },
    ],
  })
  const userRepository = fakeRepository<'iam_user'>({
    findPage: {
      data: [
        ana,
      ],
      meta: {
        limit: 20,
        mode: 'page',
        page: 1,
        total_items: 1,
        total_pages: 1,
      },
    },
  })

  return {
    ana,
    listUsers: new ListUsersUseCase(userRepository),
    userRepository,
  }
}

describe('ListUsersUseCase', () => {
  it('reads one page in the order and search asked, each person described with every organization and role', async () => {
    const { ana, listUsers: list, userRepository } = listUsers()

    const page = await list.execute({
      query: {
        pagination: PAGE,
        search: {
          fields: [
// turystack:if email_required
            'email',
// turystack:else
            'phone',
// turystack:end
            'name',
          ],
          mode: 'contains',
          term: 'ana',
        },
        sort: [
          {
            direction: 'asc',
            field: 'last_signed_in_at',
          },
        ],
      },
    }, SYSTEM)
    const [options] = vi.mocked(userRepository.findPage).mock.calls[0] ?? []

    expect(options).toMatchObject({
      pagination: PAGE,
      search: {
        fields: [
// turystack:if email_required
          'email',
// turystack:else
          'phone',
// turystack:end
          'name',
        ],
        mode: 'contains',
        term: 'ana',
      },
      sort: [
        {
          direction: 'asc',
          field: 'last_signed_in_at',
        },
      ],
    })
    expect(options?.with).toMatchObject({
      memberships: {
        with: {
          organization: {
            columns: {
              name: true,
            },
          },
          role: {
            columns: {
              name: true,
            },
          },
        },
      },
    })
    expect(page.data).toEqual([
      {
        ...ana.describe(),
        memberships: ana.memberships,
      },
    ])
  })

  it('keeps on each person only the organizations of the kind asked', async () => {
    const { listUsers: list } = listUsers()

    const customers = await list.execute({
      query: {
        organization_kind: {
          operator: 'in',
          values: [
            'customer',
          ],
        },
        pagination: PAGE,
        sort: [],
      },
    }, SYSTEM)

    expect(
      customers.data[0]?.memberships.map(
        (membership) => membership.organization.name,
      ),
    ).toEqual([
      'Acme Viagens',
    ])
  })

// turystack:if email
  it('keeps the people whose email is verified, or the ones whose is not', async () => {
    const { listUsers: list, userRepository } = listUsers()

    for (const verified of [
      true,
      false,
    ]) {
      await list.execute({
        query: {
          email_verified: verified,
          pagination: PAGE,
          sort: [],
        },
      }, SYSTEM)
    }

    const [verified, unverified] = vi
      .mocked(userRepository.findPage)
      .mock.calls.map(([options]) => readQuery(options).where)

    expect(JSON.stringify(verified)).toContain('isNotNull')
    expect(JSON.stringify(unverified)).toContain('isNull')
  })
// turystack:end
})

describe('ListUsersUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      ListUsersUseCase,
      SeedIam,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let listUsers: ListUsersUseCase

  afterEach(() => {
    vi.restoreAllMocks()
  })

  async function person(email: string) {
    return database.repository('iam_user').insert({
      ...mockUserContacts(email),
      name: email.split('@')[0] ?? email,
    }, SYSTEM)
  }

  async function customer(slug: string) {
    return database.repository('iam_organization').insert({
      kind: 'customer',
      name: slug.toUpperCase(),
      slug,
      status: 'active',
// turystack:if workspaces
      workspace_mode: 'multi',
// turystack:end
    }, SYSTEM)
  }

  async function shippedRole(key: string) {
    return database.repository('iam_role').findFirstOrThrow(
      { ...SYSTEM,
      where: (fields, { and, eq, isNull }) =>
        and(eq(fields.key, key), isNull(fields.organization_id)),
      },
      () => new Error('not seeded'),
    )
  }

  async function join(userId: PrefixedId<'usr'>, organizationId: PrefixedId<'org'>, key: string) {
    await database.repository('iam_membership').insert({
      organization_id: organizationId,
      role_id: (await shippedRole(key)).role_id,
      status: 'active',
      user_id: userId,
// turystack:if workspaces
      workspace_id: null,
// turystack:end
    }, SYSTEM)
  }

  async function people() {
    const platform = await database
      .repository('iam_organization')
      .findFirstOrThrow(
        { ...SYSTEM,
          where: (fields, { eq }) => eq(fields.slug, PLATFORM_ORGANIZATION_SLUG),
        },
        () => new Error('not seeded'),
      )
    const acme = await customer('acme')
    const globex = await customer('globex')
    const initech = await customer('initech')
    const ana = await person('ana@acme.test')
    const bia = await person('bia@acme.test')
    const caio = await person('caio@platform.test')
    const dani = await person('dani@nowhere.test')

    await join(ana.user_id, acme.organization_id, 'owner')
    await join(ana.user_id, globex.organization_id, 'member')
    await join(ana.user_id, initech.organization_id, 'admin')
    await join(bia.user_id, acme.organization_id, 'member')
    await join(caio.user_id, platform.organization_id, 'operator')

    return {
      acme,
      ana,
      bia,
      caio,
      dani,
      globex,
    }
  }

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    listUsers = database.get(ListUsersUseCase)
  })

  databaseTest('pages the customers’ people by name, each with every customer organization and its role', async () => {
    const { ana, bia } = await people()

    const page = await listUsers.execute({
      query: {
        organization_kind: {
          operator: 'in',
          values: [
            'customer',
          ],
        },
        pagination: PAGE,
        sort: [
          {
            direction: 'asc',
            field: 'name',
          },
        ],
      },
    }, SYSTEM)

    expect(page.data.map((user) => user.user_id)).toEqual([
      ana.user_id,
      bia.user_id,
    ])
    expect(
      page.data[0]?.memberships
        .map((membership) => [
          membership.organization.name,
          membership.role.key,
        ])
        .sort(),
    ).toEqual([
      [
        'ACME',
        'owner',
      ],
      [
        'GLOBEX',
        'member',
      ],
      [
        'INITECH',
        'admin',
      ],
    ])
  })

  databaseTest('pages the team apart, and the people of one organization when asked', async () => {
    const { ana, caio, globex } = await people()

    const team = await listUsers.execute({
      query: {
        organization_kind: {
          operator: 'in',
          values: [
            'platform',
          ],
        },
        pagination: PAGE,
        sort: [],
      },
    }, SYSTEM)
    const ofGlobex = await listUsers.execute({
      query: {
        organization_id: {
          operator: 'in',
          values: [
            globex.organization_id,
          ],
        },
        organization_kind: {
          operator: 'in',
          values: [
            'customer',
          ],
        },
        pagination: PAGE,
        sort: [],
      },
    }, SYSTEM)

    expect(team.data.map((user) => user.user_id)).toEqual([
      caio.user_id,
    ])
    expect(team.data[0]?.memberships.map((membership) => membership.role.key)).toEqual([
      'operator',
    ])
    expect(ofGlobex.data.map((user) => user.user_id)).toEqual([
      ana.user_id,
    ])
  })

  databaseTest('keeps the people with, without and outside an organization, a removed one never counting', async () => {
    const { acme, ana, bia, caio, dani, globex } = await people()
    const removed = await customer('removed')
    const elisa = await person('elisa@removed.test')

    await join(elisa.user_id, removed.organization_id, 'owner')
    await database
      .repository('iam_organization')
      .softDeleteById(removed.organization_id, SYSTEM)

    const among = [
      ana,
      bia,
      caio,
      dani,
      elisa,
    ].map((user) => user.user_id)
    const names = async (
      query: Pick<UserListQuery, 'organization_id' | 'organization_kind'>,
    ) => {
      const page = await listUsers.execute({
        query: {
          ...query,
          pagination: PAGE,
          sort: [
            {
              direction: 'asc',
              field: 'name',
            },
          ],
        },
      }, SYSTEM)

      return page.data
        .filter((user) => among.includes(user.user_id))
        .map((user) => user.name)
    }

    for (const field of [
      'organization_id',
      'organization_kind',
    ] as const) {
      expect(await names({ [field]: { operator: 'present' } })).toEqual([
        'ana',
        'bia',
        'caio',
      ])
      expect(await names({ [field]: { operator: 'empty' } })).toEqual([
        'dani',
        'elisa',
      ])
    }

    expect(
      await names({
        organization_kind: {
          operator: 'not_in',
          values: [
            'customer',
          ],
        },
      }),
    ).toEqual([
      'caio',
      'dani',
      'elisa',
    ])
    expect(
      await names({
        organization_id: {
          operator: 'not_in',
          values: [
            globex.organization_id,
          ],
        },
      }),
    ).toEqual([
      'bia',
      'caio',
      'dani',
      'elisa',
    ])
    expect(
      await names({
        organization_id: {
          operator: 'in',
          values: [
            acme.organization_id,
            removed.organization_id,
          ],
        },
      }),
    ).toEqual([
      'ana',
      'bia',
    ])
  })

  databaseTest('reads the organizations inside the page’s own queries: as many for one person as for many', async () => {
    await people()

    const driver: string = 'pg'
    const pg = (await import(driver)) as {
      default: {
        Client: {
          prototype: {
            query: (...input: unknown[]) => unknown
          }
        }
      }
    }
    const query = vi.spyOn(pg.default.Client.prototype, 'query')
    const customers: Pick<UserListQuery, 'organization_kind' | 'sort'> = {
      organization_kind: {
        operator: 'in',
        values: [
          'customer',
        ],
      },
      sort: [],
    }

    const one = await listUsers.execute({
      query: {
        ...customers,
        pagination: {
          ...PAGE,
          limit: 1,
        },
      },
    }, SYSTEM)
    const forOne = query.mock.calls.length

    query.mockClear()

    const many = await listUsers.execute({
      query: {
        ...customers,
        pagination: PAGE,
      },
    }, SYSTEM)
    const forMany = query.mock.calls.length

    expect(one.data).toHaveLength(1)
    expect(many.data).toHaveLength(2)
    expect(
      many.data.flatMap((user) => user.memberships).length,
    ).toBeGreaterThan(many.data.length)
    expect(forOne).toBeGreaterThan(0)
    expect(forMany).toBe(forOne)
  })
})
