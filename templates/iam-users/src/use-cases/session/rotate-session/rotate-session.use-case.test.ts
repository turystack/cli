import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { describe, expect, it, vi } from 'vitest'
import { fixedClock } from '@turystack/nestjs-context/testing'
import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'
import {
  mockSession,
  REFRESH_GRACE_SECONDS,
  SessionRevoked,
  SessionRotated,
} from '@/entities/session/index.js'
import { RotateSessionUseCase } from '@/use-cases/session/rotate-session/index.js'
import { ClockService, ContextModule } from '@turystack/nestjs-context'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { iamTables } from '@/database.tables.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { PublisherService } from '@turystack/nestjs-events/publisher'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { mockUserContacts } from '@/entities/user/index.js'

const SYSTEM = {
  reader: systemReader(),
}

const publisherService = {
  publish: vi.fn(),
} as unknown as PublisherService

const NOW = new Date('2026-09-07T09:41:00.000Z')
const SESSION_ID: PrefixedId<'ses'> = 'ses_00UTbTz3Q02vbMIZo4Vbukdc'
const ANA: PrefixedId<'usr'> = 'usr_00UTbTGAj02vptbQdLyYx7M8'
const EXPIRES_AT = new Date('2026-10-07T09:41:00.000Z')

function rotateSession(
  session: unknown,
  rotated: unknown[] = [
    mockSession(),
  ],
  current: unknown = mockSession(),
) {
  const sessionRepository = fakeRepository<'iam_session'>({
    findById: current,
    findFirst: session,
    updateById: mockSession(),
    updateMany: rotated,
  })

  return {
    rotateSession: new RotateSessionUseCase(sessionRepository, fixedClock(NOW), publisherService),
    sessionRepository,
  }
}

function replaced(secondsAgo: number) {
  return mockSession({
    last_used_at: new Date(NOW.getTime() - secondsAgo * 1000),
    previous_refresh_token_hash: 'previous-hash',
  })
}

describe('RotateSessionUseCase', () => {
  it('refuses a session signed in through another client, before anything is written', async () => {
    const { rotateSession: rotate, sessionRepository } = rotateSession(
      mockSession(),
    )

    await expect(
      rotate.execute({
        client: 'backoffice',
        expires_at: EXPIRES_AT,
        next_refresh_token_hash: 'next-hash',
        refresh_token_hash: 'current-hash',
      }, SYSTEM),
    ).resolves.toEqual({
      outcome: 'refused',
    })
    expect(sessionRepository.updateMany).not.toHaveBeenCalled()
  })

  it('revokes the session a replaced token names after its grace, whatever the client that presents it', async () => {
    const { rotateSession: rotate, sessionRepository } = rotateSession(
      replaced(REFRESH_GRACE_SECONDS + 1),
    )

    await expect(
      rotate.execute({
        client: 'backoffice',
        expires_at: EXPIRES_AT,
        next_refresh_token_hash: 'next-hash',
        refresh_token_hash: 'previous-hash',
      }, SYSTEM),
    ).resolves.toEqual({
      outcome: 'refused',
    })

    const [argument] =
      vi.mocked(sessionRepository.updateMany).mock.calls[0] ?? []

    expect(argument?.data).toMatchObject({
      revoke_reason: 'refresh_reuse',
    })
  })

  it('swaps the current token for the next, keeping the one replaced for the grace window', async () => {
    const { rotateSession: rotate, sessionRepository } = rotateSession(
      mockSession(),
    )

    await expect(
      rotate.execute({
        expires_at: EXPIRES_AT,
        next_refresh_token_hash: 'next-hash',
        refresh_token_hash: 'current-hash',
      }, SYSTEM),
    ).resolves.toEqual({
      client_id: 'customer',
      outcome: 'rotated',
      session_id: SESSION_ID,
      user_id: ANA,
    })

    const [found] = vi.mocked(sessionRepository.findFirst).mock.calls[0] ?? []
    const [argument] =
      vi.mocked(sessionRepository.updateMany).mock.calls[0] ?? []

    expect(readQuery(found).where).toEqual({
      or: [
        {
          eq: [
            'refresh_token_hash',
            'current-hash',
          ],
        },
        {
          eq: [
            'previous_refresh_token_hash',
            'current-hash',
          ],
        },
      ],
    })
    expect(argument?.data).toEqual({
      expires_at: EXPIRES_AT,
      last_used_at: NOW,
      previous_refresh_token_hash: 'current-hash',
      refresh_token_hash: 'next-hash',
    })
    expect(readQuery(argument).where).toEqual({
      and: [
        {
          eq: [
            'session_id',
            SESSION_ID,
          ],
        },
        {
          eq: [
            'refresh_token_hash',
            'current-hash',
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
    expect(publisherService.publish).toHaveBeenCalledWith(
      SessionRotated,
      expect.objectContaining({
        session_id: 'ses_00UTbTz3Q02vbMIZo4Vbukdc',
      }),
    )
  })

  it('answers replayed when a concurrent refresh rotated the token first', async () => {
    const { rotateSession: rotate } = rotateSession(mockSession(), [])

    await expect(
      rotate.execute({
        expires_at: EXPIRES_AT,
        next_refresh_token_hash: 'next-hash',
        refresh_token_hash: 'current-hash',
      }, SYSTEM),
    ).resolves.toEqual({
      client_id: 'customer',
      outcome: 'replayed',
      session_id: SESSION_ID,
      user_id: ANA,
    })
  })

  it('refuses, publishing nothing, when a concurrent request revoked the session before the rotation wrote', async () => {
    vi.mocked(publisherService.publish).mockClear()

    const { rotateSession: rotate } = rotateSession(
      mockSession(),
      [],
      mockSession({
        revoke_reason: 'sign_out',
        revoked_at: NOW,
        status: 'revoked',
      }),
    )

    await expect(
      rotate.execute({
        expires_at: EXPIRES_AT,
        next_refresh_token_hash: 'next-hash',
        refresh_token_hash: 'current-hash',
      }, SYSTEM),
    ).resolves.toEqual({
      outcome: 'refused',
    })
    expect(publisherService.publish).not.toHaveBeenCalled()
  })

  it('answers replayed, writing nothing, for the token just replaced within the grace window', async () => {
    const { rotateSession: rotate, sessionRepository } = rotateSession(
      replaced(REFRESH_GRACE_SECONDS),
    )

    await expect(
      rotate.execute({
        expires_at: EXPIRES_AT,
        next_refresh_token_hash: 'next-hash',
        refresh_token_hash: 'previous-hash',
      }, SYSTEM),
    ).resolves.toEqual({
      client_id: 'customer',
      outcome: 'replayed',
      session_id: SESSION_ID,
      user_id: ANA,
    })
    expect(sessionRepository.updateMany).not.toHaveBeenCalled()
    expect(sessionRepository.updateById).not.toHaveBeenCalled()
  })

  it('revokes the session when the replaced token comes back after the grace window', async () => {
    const { rotateSession: rotate, sessionRepository } = rotateSession(
      replaced(REFRESH_GRACE_SECONDS + 1),
    )

    await expect(
      rotate.execute({
        expires_at: EXPIRES_AT,
        next_refresh_token_hash: 'next-hash',
        refresh_token_hash: 'previous-hash',
      }, SYSTEM),
    ).resolves.toEqual({
      outcome: 'refused',
    })
    const [argument] =
      vi.mocked(sessionRepository.updateMany).mock.calls[0] ?? []

    expect(argument?.data).toEqual({
      revoke_reason: 'refresh_reuse',
      revoked_at: NOW,
      status: 'revoked',
    })
    expect(readQuery(argument).where).toEqual({
      and: [
        {
          eq: [
            'session_id',
            SESSION_ID,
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
    expect(sessionRepository.updateById).not.toHaveBeenCalled()
    expect(publisherService.publish).toHaveBeenLastCalledWith(
      SessionRevoked,
      expect.objectContaining({
        session_id: 'ses_00UTbTz3Q02vbMIZo4Vbukdc',
      }),
    )
  })

  it('publishes no revocation when a concurrent request revoked the session before the reuse did', async () => {
    vi.mocked(publisherService.publish).mockClear()

    const { rotateSession: rotate, sessionRepository } = rotateSession(
      replaced(REFRESH_GRACE_SECONDS + 1),
      [],
    )

    await expect(
      rotate.execute({
        expires_at: EXPIRES_AT,
        next_refresh_token_hash: 'next-hash',
        refresh_token_hash: 'previous-hash',
      }, SYSTEM),
    ).resolves.toEqual({
      outcome: 'refused',
    })
    expect(sessionRepository.updateMany).toHaveBeenCalledTimes(1)
    expect(publisherService.publish).not.toHaveBeenCalled()
  })

  it('refuses, writing nothing, a token of a session no longer live', async () => {
    const { rotateSession: rotate, sessionRepository } = rotateSession(
      mockSession({
        revoke_reason: 'sign_out',
        revoked_at: NOW,
        status: 'revoked',
      }),
    )

    await expect(
      rotate.execute({
        expires_at: EXPIRES_AT,
        next_refresh_token_hash: 'next-hash',
        refresh_token_hash: 'current-hash',
      }, SYSTEM),
    ).resolves.toEqual({
      outcome: 'refused',
    })
    expect(sessionRepository.updateById).not.toHaveBeenCalled()
    expect(sessionRepository.updateMany).not.toHaveBeenCalled()
  })

  it('refuses a token no session knows', async () => {
    const { rotateSession: rotate, sessionRepository } =
      rotateSession(undefined)

    await expect(
      rotate.execute({
        expires_at: EXPIRES_AT,
        next_refresh_token_hash: 'next-hash',
        refresh_token_hash: 'unknown-hash',
      }, SYSTEM),
    ).resolves.toEqual({
      outcome: 'refused',
    })
    expect(sessionRepository.updateMany).not.toHaveBeenCalled()
  })
})

describe('RotateSessionUseCase, on the database', () => {
  const EXPIRES_AT = new Date('2100-01-01T00:00:00.000Z')

  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      RotateSessionUseCase,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    tables: iamTables,
  })

  let database: DatabaseCase
  let rotateSession: RotateSessionUseCase

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    rotateSession = database.get(RotateSessionUseCase)
  })

  async function opened(lastUsedAt = database.get(ClockService).now()) {
    const ana = await database.repository('iam_user').insert({
      ...mockUserContacts('ana@acme.test'),
      name: 'Ana Ribeiro',
    }, SYSTEM)

    return database.repository('iam_session').insert({
      client: 'customer',
      expires_at: EXPIRES_AT,
      last_used_at: lastUsedAt,
      method: '__SESSION_METHOD__',
      refresh_token_hash: 'first-hash',
      status: 'active',
      user_id: ana.user_id,
    }, SYSTEM)
  }

  databaseTest(
    'rotates once when two refreshes race with the same token: the second is a replay',
    {
      meta: {
        committed: true,
      },
    },
    async () => {
    const session = await opened()

    const outcomes = await Promise.all([
      rotateSession.execute({
        expires_at: EXPIRES_AT,
        next_refresh_token_hash: 'second-hash',
        refresh_token_hash: 'first-hash',
      }, SYSTEM),
      rotateSession.execute({
        expires_at: EXPIRES_AT,
        next_refresh_token_hash: 'third-hash',
        refresh_token_hash: 'first-hash',
      }, SYSTEM),
    ])
    const stored = await database.repository('iam_session').findById(session.session_id, SYSTEM)

    expect(outcomes.map((rotation) => rotation.outcome).sort()).toEqual([
      'replayed',
      'rotated',
    ])
    const winner = await database.repository('iam_session').exists({ ...SYSTEM,
      where: (fields, { and, eq, inArray }) =>
        and(
          eq(fields.session_id, session.session_id),
          eq(fields.previous_refresh_token_hash, 'first-hash'),
          inArray(fields.refresh_token_hash, [
            'second-hash',
            'third-hash',
          ]),
        ),
    })

    expect(stored?.status).toBe('active')
    expect(winner).toBe(true)
  })

  databaseTest('revokes the session when the replaced token comes back after the grace window', async () => {
    const session = await opened(new Date('2026-01-01T00:00:00.000Z'))

    await rotateSession.execute({
      expires_at: EXPIRES_AT,
      next_refresh_token_hash: 'second-hash',
      refresh_token_hash: 'first-hash',
    }, SYSTEM)
    await database.repository('iam_session').updateById(session.session_id, {
      last_used_at: new Date('2026-01-01T00:00:00.000Z'),
    }, SYSTEM)

    await expect(
      rotateSession.execute({
        expires_at: EXPIRES_AT,
        next_refresh_token_hash: 'stolen-next-hash',
        refresh_token_hash: 'first-hash',
      }, SYSTEM),
    ).resolves.toEqual({
      outcome: 'refused',
    })
    await expect(
      rotateSession.execute({
        expires_at: EXPIRES_AT,
        next_refresh_token_hash: 'third-hash',
        refresh_token_hash: 'second-hash',
      }, SYSTEM),
    ).resolves.toEqual({
      outcome: 'refused',
    })

    const stored = await database.repository('iam_session').findById(session.session_id, SYSTEM)

    expect(stored).toMatchObject({
      revoke_reason: 'refresh_reuse',
      status: 'revoked',
    })
  })

  function revokedRightAfterTheRead(sessionId: PrefixedId<'ses'>) {
    const sessions = database.repository('iam_session')
    const read = sessions.findFirst.bind(sessions)

    return vi
      .spyOn(sessions, 'findFirst')
      .mockImplementationOnce(async (options) => {
        const found = await read(options)

        await sessions.updateById(sessionId, {
          revoke_reason: 'sign_out',
          revoked_at: database.get(ClockService).now(),
          status: 'revoked',
        }, SYSTEM)

        return found
      })
  }

  databaseTest('keeps the sign-out that won the race and publishes no reuse revocation for it', async () => {
    const session = await opened(new Date('2026-01-01T00:00:00.000Z'))

    await rotateSession.execute({
      expires_at: EXPIRES_AT,
      next_refresh_token_hash: 'second-hash',
      refresh_token_hash: 'first-hash',
    }, SYSTEM)
    await database.repository('iam_session').updateById(session.session_id, {
      last_used_at: new Date('2026-01-01T00:00:00.000Z'),
    }, SYSTEM)

    const read = revokedRightAfterTheRead(session.session_id)
    const publish = vi.spyOn(database.get(PublisherService), 'publish')

    publish.mockClear()

    await expect(
      rotateSession.execute({
        expires_at: EXPIRES_AT,
        next_refresh_token_hash: 'stolen-next-hash',
        refresh_token_hash: 'first-hash',
      }, SYSTEM),
    ).resolves.toEqual({
      outcome: 'refused',
    })

    expect(read).toHaveBeenCalledTimes(1)
    read.mockRestore()

    const stored = await database.repository('iam_session').findById(session.session_id, SYSTEM)

    expect(stored).toMatchObject({
      revoke_reason: 'sign_out',
      status: 'revoked',
    })
    expect(publish).not.toHaveBeenCalled()

    publish.mockRestore()
  })

  databaseTest('refuses a rotation whose session a sign-out revoked between the read and the write', async () => {
    const session = await opened()
    const read = revokedRightAfterTheRead(session.session_id)
    const publish = vi.spyOn(database.get(PublisherService), 'publish')

    publish.mockClear()

    await expect(
      rotateSession.execute({
        expires_at: EXPIRES_AT,
        next_refresh_token_hash: 'second-hash',
        refresh_token_hash: 'first-hash',
      }, SYSTEM),
    ).resolves.toEqual({
      outcome: 'refused',
    })
    expect(read).toHaveBeenCalled()
    read.mockRestore()

    const stored = await database.repository('iam_session').findById(session.session_id, SYSTEM)

    expect(stored).toMatchObject({
      previous_refresh_token_hash: null,
      refresh_token_hash: 'first-hash',
      revoke_reason: 'sign_out',
      status: 'revoked',
    })
    expect(publish).not.toHaveBeenCalled()

    publish.mockRestore()
  })
})
