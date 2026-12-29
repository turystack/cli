import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { describe, expect, it, vi } from 'vitest'
import { ContextModule } from '@turystack/nestjs-context'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { iamTables } from '@/database.tables.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { ClockService } from '@turystack/nestjs-context'

import { fixedClock } from '@turystack/nestjs-context/testing'
import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'

import { mockSession } from '@/entities/session/index.js'
import { ListSessionsUseCase } from '@/use-cases/session/list-sessions/index.js'
import { mockUserContacts } from '@/entities/user/index.js'

const SYSTEM = {
  reader: systemReader(),
}


const NOW = new Date('2026-09-07T09:41:00.000Z')
const ANA: PrefixedId<'usr'> = 'usr_00UTbTGAj02vptbQdLyYx7M8'
const CURRENT: PrefixedId<'ses'> = 'ses_00UTbTz3Q02vbMIZo4Vbukdc'
const OTHER: PrefixedId<'ses'> = 'ses_00UTbTz3Q02vbMIZo4Vbukdd'

const PAGINATION = {
  limit: 10,
  mode: 'page',
  page: 2,
} as const

describe('ListSessionsUseCase', () => {
  it('pages the person’s live sessions, most recently used first, marking the current one', async () => {
    const sessionRepository = fakeRepository<'iam_session'>({
      findPage: {
        data: [
          mockSession({
            session_id: OTHER,
          }),
          mockSession(),
        ],
        meta: {
          limit: 10,
          mode: 'page',
          page: 2,
          total_items: 12,
          total_pages: 2,
        },
      },
    })
    const listSessions = new ListSessionsUseCase(sessionRepository, fixedClock(NOW))

    const listed = await listSessions.execute({
      query: {
        pagination: PAGINATION,
      },
      session_id: CURRENT,
      user_id: ANA,
    }, SYSTEM)

    const options = vi.mocked(sessionRepository.findPage).mock.calls[0]?.[0]
    const query = readQuery(options)

    expect(
      listed.data.map((session) => [
        session.session_id,
        session.current,
      ]),
    ).toEqual([
      [
        OTHER,
        false,
      ],
      [
        CURRENT,
        true,
      ],
    ])
    expect(listed.meta).toEqual({
      limit: 10,
      mode: 'page',
      page: 2,
      total_items: 12,
      total_pages: 2,
    })
    expect(listed.data[0]).not.toHaveProperty('refresh_token_hash')
    expect(options).toMatchObject({
      pagination: PAGINATION,
      sort: [
        {
          direction: 'desc',
          field: 'last_used_at',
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
          eq: [
            'status',
            'active',
          ],
        },
        {
          gt: [
            'expires_at',
            NOW,
          ],
        },
      ],
    })
  })
})

describe('ListSessionsUseCase, on the database', () => {
  const DAY = 86_400_000

  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      ListSessionsUseCase,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    tables: iamTables,
  })

  let database: DatabaseCase
  let listSessions: ListSessionsUseCase

  function now() {
    return database.get(ClockService).now().getTime()
  }

  async function person(email: string) {
    return database.repository('iam_user').insert({
      ...mockUserContacts(email),
      name: email.split('@')[0] ?? email,
    }, SYSTEM)
  }

  async function opened(
    userId: PrefixedId<'usr'>,
    refreshTokenHash: string,
    scope: {
      expires_at?: Date
      organization_id?: PrefixedId<'org'> | null
      status?: 'active' | 'expired' | 'revoked'
// turystack:if workspaces
      workspace_id?: PrefixedId<'wks'> | null
// turystack:end
    } = {},
  ) {
    return database.repository('iam_session').insert({
      client: 'console',
      expires_at: scope.expires_at ?? new Date(now() + DAY),
      last_used_at: new Date(now()),
      method: '__SESSION_METHOD__',
      organization_id: scope.organization_id ?? null,
      refresh_token_hash: refreshTokenHash,
      revoke_reason: scope.status === 'revoked' ? 'sign_out' : null,
      revoked_at: scope.status === 'revoked' ? new Date(now()) : null,
      status: scope.status ?? 'active',
      user_id: userId,
// turystack:if workspaces
      workspace_id: scope.workspace_id ?? null,
// turystack:end
    }, SYSTEM)
  }

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    listSessions = database.get(ListSessionsUseCase)
  })

  databaseTest('pages the person’s live sessions only, marking the current one', async () => {
    const ana = await person('ana@acme.test')
    const bia = await person('bia@acme.test')
    const current = await opened(ana.user_id, 'current')

    await opened(ana.user_id, 'lapsed', {
      expires_at: new Date(now() - DAY),
    })
    await opened(ana.user_id, 'revoked', {
      status: 'revoked',
    })
    await opened(bia.user_id, 'someone-else')

    const page = await listSessions.execute({
      query: {
        pagination: {
          limit: 20,
          mode: 'page',
          page: 1,
        },
      },
      session_id: current.session_id,
      user_id: ana.user_id,
    }, SYSTEM)

    expect(page.data).toEqual([
      expect.objectContaining({
        current: true,
        session_id: current.session_id,
      }),
    ])
  })
})
