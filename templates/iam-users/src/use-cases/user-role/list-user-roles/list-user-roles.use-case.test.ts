import type { PrefixedId } from '@turystack/fields'
import { describe, expect, it, vi } from 'vitest'

import { ContextModule, systemReader } from '@turystack/nestjs-context'
import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'

import type { Actor } from '@/support/iam.authority.js'
import { iamExceptions } from '@/support/iam.exceptions.js'
import { SeedIam } from '@/support/iam.seed.js'

import { iamTables } from '@/database.tables.js'
import { PLATFORM_PERMISSION_KEYS, type Role } from '@/entities/role/index.js'
import {
  MEMBER_RELATIONS,
  type MemberListQuery,
  mockUserRole,
} from '@/entities/user-role/index.js'
import { ListUserRolesUseCase } from '@/use-cases/user-role/list-user-roles/index.js'
import { mockUserContacts } from '@/entities/user/index.js'
// turystack:if !email_required
import { mockPhoneOf } from '@/entities/user/index.js'
// turystack:end

const SYSTEM = {
  reader: systemReader(),
}

const ROLE_ID: PrefixedId<'rol'> = 'rol_00UTbRnXx02ycDK28bqmNXUm'

const LEAD: Actor = {
  permissions: PLATFORM_PERMISSION_KEYS,
  user_id: 'usr_00UTbTGAj02vptbQdLyYx7Ob',
}

const query: MemberListQuery = {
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
}

function listMembers(findPage: unknown) {
  const userRoleRepository = fakeRepository<'iam_user_role'>({
    findPage,
  })

  return {
    listMembers: new ListUserRolesUseCase(userRoleRepository),
    userRoleRepository,
  }
}

describe('ListUserRolesUseCase', () => {
  it('pages the team, each member described for the actor', async () => {
    const { listMembers: list, userRoleRepository } = listMembers({
      data: [
        Object.assign(mockUserRole(), {
          role: {
            key: 'operator',
            name: 'Operator',
            role_id: ROLE_ID,
            role_permissions: [],
            user_roles: [],
          },
          user: {
// turystack:if email_required
            email: 'ana@acme.test',
// turystack:else
            phone: '+5511998877665',
// turystack:end
            name: 'Ana Ribeiro',
            user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
          },
        }),
      ],
      total: 1,
    })

    const page = await list.execute(
      {
        actor: LEAD,
        query,
      },
      SYSTEM,
    )

    expect(userRoleRepository.findPage).toHaveBeenCalledWith({
      ...SYSTEM,
      filter: {
        role_id: undefined,
      },
      pagination: query.pagination,
      sort: query.sort,
      where: {
        audience: 'platform',
      },
      with: MEMBER_RELATIONS,
    })
    expect(page).toMatchObject({
      data: [
        {
          role: {
            key: 'operator',
          },
          user: {
// turystack:if email_required
            email: 'ana@acme.test',
// turystack:else
            phone: '+5511998877665',
// turystack:end
          },
        },
      ],
      total: 1,
    })
  })

  it('searches the members by the person, in every mode, and filters by role', async () => {
    const { listMembers: list, userRoleRepository } = listMembers({
      data: [],
      total: 0,
    })
    const modes = [
      'contains',
      'starts_with',
      'exact',
    ] as const

    for (const mode of modes) {
      await list.execute(
        {
          actor: LEAD,
          query: {
            ...query,
            role_id: {
              operator: 'in',
              values: [
                ROLE_ID,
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
          },
        },
        SYSTEM,
      )
    }

    const calls = vi.mocked(userRoleRepository.findPage).mock.calls

    expect(calls[0]?.[0]).toMatchObject({
      filter: {
        role_id: {
          values: [
            ROLE_ID,
          ],
        },
      },
    })
    expect(calls.map(([options]) => readQuery(options).where)).toEqual(
      modes.map((mode) => ({
        and: [
          {
            eq: [
              'audience',
              'platform',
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

describe('ListUserRolesUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      ListUserRolesUseCase,
      SeedIam,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let listMembers: ListUserRolesUseCase

  async function shippedRole(key: string) {
    return database.repository('iam_role').findFirstOrThrow(
      {
        ...SYSTEM,
        where: (fields, { eq }) => eq(fields.key, key),
      },
      () => new Error(`no shipped role ${key}`),
    )
  }

  async function supportRole() {
    return database.repository('iam_role').insert(
      {
        audience: 'platform',
        key: 'suporte',
        name: 'Suporte',
      },
      SYSTEM,
    )
  }

  async function holding(
    role: Pick<Role, 'audience' | 'role_id'>,
    email: string,
    name: string,
    createdAt = new Date('2026-09-01T00:00:00.000Z'),
  ) {
    const user = await database.repository('iam_user').insert(
      {
        ...mockUserContacts(email),
        name,
      },
      SYSTEM,
    )

    return database.repository('iam_user_role').insert(
      {
        audience: role.audience,
        created_at: createdAt,
        role_id: role.role_id,
        user_id: user.user_id,
      },
      SYSTEM,
    )
  }

  async function names(overrides: Partial<MemberListQuery>) {
    const page = await listMembers.execute(
      {
        actor: LEAD,
        query: {
          ...query,
          ...overrides,
        },
      },
      SYSTEM,
    )

    return page.data.map((entry) => entry.user.name)
  }

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    listMembers = database.get(ListUserRolesUseCase)
  })

  databaseTest('pages only the team, never a customer, with their relations and verdicts', async () => {
    await holding(await shippedRole('operator'), 'ana@acme.test', 'Ana Ribeiro')
    await holding(
      await supportRole(),
      'bia@acme.test',
      'Bia Souza',
      new Date('2026-09-02T00:00:00.000Z'),
    )
    await holding(await shippedRole('customer'), 'caio@acme.test', 'Caio Lima')

    const page = await listMembers.execute(
      {
        actor: LEAD,
        query,
      },
      SYSTEM,
    )
    const refused = {
      allowed: false,
      reason: iamExceptions.lastOperator.code,
    }

    expect(page.data).toEqual([
      expect.objectContaining({
        can: {
          change_role: refused,
          delete: refused,
        },
        role: expect.objectContaining({
          key: 'operator',
        }),
        user: expect.objectContaining({
          name: 'Ana Ribeiro',
        }),
      }),
      expect.objectContaining({
        role: expect.objectContaining({
          key: 'suporte',
        }),
        user: expect.objectContaining({
          name: 'Bia Souza',
        }),
      }),
    ])
  })

  databaseTest('finds members by the person’s name or contact, accents aside, and filters them by role', async () => {
    const support = await supportRole()
    await holding(await shippedRole('operator'), 'joao@acme.test', 'João Lima')
    const bia = await holding(support, 'bia@acme.test', 'Bia Souza')

    expect(
      await names({
        search: {
          fields: [
            'name',
          ],
          mode: 'contains',
          term: 'JOAO',
        },
      }),
    ).toEqual([
      'João Lima',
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
    expect(
      await names({
        role_id: {
          operator: 'in',
          values: [
            support.role_id,
          ],
        },
      }),
    ).toEqual([
      'Bia Souza',
    ])

    // Whoever was removed keeps their place listed, and is still found by it.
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
  })
})
