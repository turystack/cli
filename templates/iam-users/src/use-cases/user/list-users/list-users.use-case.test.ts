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
    user_roles: [
      {
        audience: 'customer',
        role: {
          key: 'customer',
          name: 'Customer',
          role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
        },
      },
      {
        audience: 'platform',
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
  it('reads one page in the order and search asked, each person described with every role they hold', async () => {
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
      user_roles: {
        columns: {
          audience: true,
        },
      },
    })
    expect(page.data).toEqual([
      {
        ...ana.describe(),
        roles: [
          {
            audience: 'customer',
            key: 'customer',
            name: 'Customer',
            role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
          },
          {
            audience: 'platform',
            key: 'operator',
            name: 'Operator',
            role_id: 'rol_00UTbRnXx02ycDK28bqmNXUn',
          },
        ],
      },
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

  async function holding(userId: PrefixedId<'usr'>, key: string) {
    const role = await database.repository('iam_role').findFirstOrThrow(
      {
        ...SYSTEM,
        where: (fields, { eq }) => eq(fields.key, key),
      },
      () => new Error('not seeded'),
    )

    return database.repository('iam_user_role').insert({
      audience: role.audience,
      role_id: role.role_id,
      user_id: userId,
    }, SYSTEM)
  }

  // Ana is a customer and of the team, Bia a customer, Caio of the team and Dani neither.
  async function people() {
    const ana = await person('ana@acme.test')
    const bia = await person('bia@acme.test')
    const caio = await person('caio@platform.test')
    const dani = await person('dani@nowhere.test')

    await holding(ana.user_id, 'customer')
    await holding(ana.user_id, 'operator')
    await holding(bia.user_id, 'customer')
    const onTheTeam = await holding(caio.user_id, 'operator')

    return {
      onTheTeam,
      ours: [
        ana,
        bia,
        caio,
        dani,
      ].map((user) => user.user_id),
    }
  }

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    listUsers = database.get(ListUsersUseCase)
  })

  databaseTest('pages the customers apart from the team, each person with every role they hold', async () => {
    const { onTheTeam, ours } = await people()

    async function named(audience: UserListQuery['audience']) {
      const page = await listUsers.execute({
        query: {
          audience,
          pagination: PAGE,
          sort: [
            {
              direction: 'asc',
              field: 'name',
            },
          ],
        },
      }, SYSTEM)

      return page.data.filter((user) => ours.includes(user.user_id))
    }

    const customers = await named({
      operator: 'in',
      values: [
        'customer',
      ],
    })
    const team: UserListQuery['audience'] = {
      operator: 'in',
      values: [
        'platform',
      ],
    }

    expect(customers.map((user) => user.name)).toEqual([
      'ana',
      'bia',
    ])
    expect(customers[0]?.roles.map((role) => role.key).sort()).toEqual([
      'customer',
      'operator',
    ])
    expect((await named(team)).map((user) => user.name)).toEqual([
      'ana',
      'caio',
    ])
    expect(
      (
        await named({
          operator: 'not_in',
          values: [
            'customer',
          ],
        })
      ).map((user) => user.name),
    ).toEqual([
      'caio',
      'dani',
    ])

    await database
      .repository('iam_user_role')
      .softDeleteById(onTheTeam.user_role_id, SYSTEM)

    expect((await named(team)).map((user) => user.name)).toEqual([
      'ana',
    ])
  })

  databaseTest('reads the roles inside the page’s own queries: as many for one person as for many', async () => {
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
    const customers: Pick<UserListQuery, 'audience' | 'sort'> = {
      audience: {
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
      many.data.flatMap((user) => user.roles).length,
    ).toBeGreaterThan(many.data.length)
    expect(forOne).toBeGreaterThan(0)
    expect(forMany).toBe(forOne)
  })
})
