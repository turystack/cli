import { systemReader } from '@turystack/nestjs-context'
import { describe, expect, it, vi } from 'vitest'
import { ContextModule } from '@turystack/nestjs-context'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { iamTables } from '@/database.tables.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { SeedIam } from '@/support/iam.seed.js'
import {
  Invitation,
  mockInvitedContact,
} from '@/entities/invitation/index.js'
import { ClockService } from '@turystack/nestjs-context'

import { fixedClock } from '@turystack/nestjs-context/testing'
import { fakeRepository } from '@turystack/nestjs-database/testing'
import type { Ids } from '@turystack/query-dsl'

import {
  INVITATION_RELATIONS,
  mockInvitation,
} from '@/entities/invitation/index.js'
import { ListInvitationsUseCase } from '@/use-cases/invitation/list-invitations/index.js'

const SYSTEM = {
  reader: systemReader(),
}

const NOW = new Date('2026-09-07T09:41:00.000Z')

const ACTOR = {
  permissions: [],
  user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
} as const

describe('ListInvitationsUseCase', () => {
  it('pages the invitations by the sort asked, each as the backoffice shows it', async () => {
    const pending = Object.assign(mockInvitation(), {
      role: {
        key: 'operator',
        name: 'Operator',
        role_permissions: [],
      },
    })
    const lapsed = Object.assign(
      mockInvitation({
        ...mockInvitedContact('caio@acme.test'),
        expires_at: NOW,
        invitation_id: 'ivt_00UTbTTDU02sfpk6uHV95NzN',
      }),
      {
        role: {
          key: 'admin',
          name: 'Admin',
          role_permissions: [],
        },
      },
    )
    const invitationRepository = fakeRepository<'iam_invitation'>({
      findPage: {
        data: [
          pending,
          lapsed,
        ],
        meta: {
          total: 2,
        },
      },
    })
    const listInvitations = new ListInvitationsUseCase(
      invitationRepository,
      fixedClock(NOW),
    )
    const pagination = {
      limit: 20,
      mode: 'page',
      page: 1,
    } as const

    const page = await listInvitations.execute({
      actor: ACTOR,
      query: {
        pagination,
        sort: [
          {
            direction: 'desc',
            field: 'created_at',
          },
          {
            direction: 'asc',
            field: '__INVITED_CONTACT__',
          },
        ],
      },
    }, SYSTEM)

    expect(invitationRepository.findPage).toHaveBeenCalledWith({ ...SYSTEM,
      filter: {
        role_id: undefined,
      },
      pagination,
      sort: [
        {
          direction: 'desc',
          field: 'created_at',
        },
        {
          direction: 'asc',
          field: '__INVITED_CONTACT__',
        },
      ],
      with: INVITATION_RELATIONS,
    })
    expect(page.meta).toEqual({
      total: 2,
    })
    expect(page.data).toEqual([
      expect.objectContaining({
        __INVITED_CONTACT__: '__INVITED_VALUE__',
        role: expect.objectContaining({
          key: 'operator',
        }),
        status: 'pending',
      }),
      expect.objectContaining({
        ...mockInvitedContact('caio@acme.test'),
        role: expect.objectContaining({
          key: 'admin',
        }),
        status: 'expired',
      }),
    ])
    expect(vi.mocked(invitationRepository.findPage)).toHaveBeenCalledTimes(1)
  })

  // The status asked is the one a person reads: a pending invitation past its deadline is expired.
  it('reads the status at this instant, and the term and the roles asked', async () => {
    const invitationRepository = fakeRepository<'iam_invitation'>({
      findPage: {
        data: [],
        meta: {
          total: 0,
        },
      },
    })
    const listInvitations = new ListInvitationsUseCase(
      invitationRepository,
      fixedClock(NOW),
    )
    const roleIds: Ids<'rol'> = {
      operator: 'in',
      values: [
        'rol_00UTbRpot02sfVDyugrZeHey',
      ],
    }

    for (const operator of [
      'in',
      'not_in',
    ] as const) {
      await listInvitations.execute({
        actor: ACTOR,
        query: {
          pagination: {
            limit: 10,
            mode: 'page',
            page: 1,
          },
          role_id: roleIds,
          search: {
            fields: [
              '__INVITED_CONTACT__',
            ],
            mode: 'contains',
            term: 'bia',
          },
          sort: [],
          status: {
            operator,
            values: [
              'pending',
              'expired',
              'accepted',
            ],
          },
        },
      }, SYSTEM)
    }

    const calls = vi.mocked(invitationRepository.findPage).mock.calls
    const operators = {
      and: (...parts: unknown[]) => ({
        and: parts,
      }),
      eq: (field: unknown, value: unknown) => ({
        eq: [
          field,
          value,
        ],
      }),
      gt: (field: unknown, value: unknown) => ({
        gt: [
          field,
          value,
        ],
      }),
      lte: (field: unknown, value: unknown) => ({
        lte: [
          field,
          value,
        ],
      }),
      not: (part: unknown) => ({
        not: part,
      }),
      or: (...parts: unknown[]) => ({
        or: parts,
      }),
    }
    const fields = {
      expires_at: 'expires_at',
      status: 'status',
    }
    const [included, excluded] = calls.map(([options]) => {
      const where = options.where as (
        columns: typeof fields,
        ops: typeof operators,
      ) => unknown

      return where(fields, operators)
    })

    expect(calls[0]?.[0]).toMatchObject({
      filter: {
        role_id: roleIds,
      },
      search: {
        fields: [
          '__INVITED_CONTACT__',
        ],
        term: 'bia',
      },
    })
    expect(included).toEqual({
      or: [
        {
          and: [
            {
              eq: [
                'status',
                'pending',
              ],
            },
            {
              gt: [
                'expires_at',
                NOW,
              ],
            },
          ],
        },
        {
          or: [
            {
              eq: [
                'status',
                'expired',
              ],
            },
            {
              and: [
                {
                  eq: [
                    'status',
                    'pending',
                  ],
                },
                {
                  lte: [
                    'expires_at',
                    NOW,
                  ],
                },
              ],
            },
          ],
        },
        {
          eq: [
            'status',
            'accepted',
          ],
        },
      ],
    })
    expect(excluded).toEqual({
      not: expect.anything(),
    })
  })
})

describe('ListInvitationsUseCase, on the database', () => {
  const DAY = 86_400_000

  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      ListInvitationsUseCase,
      SeedIam,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let listInvitations: ListInvitationsUseCase

  function now() {
    return database.get(ClockService).now().getTime()
  }

  async function shippedRole(key: string) {
    const role = await database.repository('iam_role').findFirstOrThrow(
      { ...SYSTEM,
        where: (fields, { eq }) =>
          eq(fields.key, key),
      },
      () => new Error(`no shipped role ${key}`),
    )

    return role.role_id
  }

  async function invited(
    email: string,
    offer: {
      expires_at?: Date
      status?: 'accepted' | 'expired' | 'pending' | 'revoked'
    } = {},
  ) {
    return database.repository('iam_invitation').insert({
      ...mockInvitedContact(email),
      expires_at: offer.expires_at ?? new Date(now() + DAY),
      role_id: await shippedRole('operator'),
      status: offer.status ?? 'pending',
      token_hash: Invitation.hashToken(email),
      user_id: null,
    }, SYSTEM)
  }

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    listInvitations = database.get(ListInvitationsUseCase)
  })

  databaseTest('pages every offer, and reads a lapsed pending one as expired', async () => {
    const ana = await invited('ana@acme.test')
    const bia = await invited('bia@acme.test', {
      expires_at: new Date(now() - DAY),
    })
    const caio = await invited('caio@acme.test', {
      status: 'revoked',
    })
    const every = await listInvitations.execute({
      actor: ACTOR,
      query: {
        pagination: {
          limit: 20,
          mode: 'page',
          page: 1,
        },
        sort: [
          {
            direction: 'asc',
            field: '__INVITED_CONTACT__',
          },
        ],
      },
    }, SYSTEM)
    const expired = await listInvitations.execute({
      actor: ACTOR,
      query: {
        pagination: {
          limit: 20,
          mode: 'page',
          page: 1,
        },
        sort: [],
        status: {
          operator: 'in',
          values: [
            'expired',
          ],
        },
      },
    }, SYSTEM)

    expect(
      Object.fromEntries(
        every.data.map((invitation) => [
          invitation.invitation_id,
          invitation.status,
        ]),
      ),
    ).toEqual({
      [ana.invitation_id]: 'pending',
      [bia.invitation_id]: 'expired',
      [caio.invitation_id]: 'revoked',
    })
    expect(expired.data.map((invitation) => invitation.invitation_id)).toEqual([
      bia.invitation_id,
    ])
  })
})
