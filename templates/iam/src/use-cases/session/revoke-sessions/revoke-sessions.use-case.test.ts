import { outsideTransaction } from '@turystack/nestjs-database'
import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { describe, expect, it, vi } from 'vitest'
import { ContextModule } from '@turystack/nestjs-context'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { iamTables } from '@/database.tables.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import type { RefreshTokenHash } from '@/entities/session/index.js'
import { ClockService } from '@turystack/nestjs-context'

import { fixedClock } from '@turystack/nestjs-context/testing'
import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'

import { iamExceptions } from '@/support/iam.exceptions.js'

import {
  mockSession,
  SessionRevoked,
} from '@/entities/session/index.js'
import { RevokeSessionsUseCase } from '@/use-cases/session/revoke-sessions/index.js'
import { PublisherService } from '@turystack/nestjs-events/publisher'
import { mockUserContacts } from '@/entities/user/index.js'

const SYSTEM = {
  reader: systemReader(),
}


const publisherService = {
  publish: vi.fn(),
} as unknown as PublisherService

const NOW = new Date('2026-09-07T09:41:00.000Z')
const ANA: PrefixedId<'usr'> = 'usr_00UTbTGAj02vptbQdLyYx7M8'
const SESSION_ID: PrefixedId<'ses'> = 'ses_00UTbTz3Q02vbMIZo4Vbukdc'
const OTHER: PrefixedId<'ses'> = 'ses_00UTbTz3Q02vbMIZo4Vbukdd'

const revoked = {
  revoked_at: NOW,
  status: 'revoked',
}

function revokeSessions(
  session = mockSession(),
  written: unknown[] = [
    mockSession(),
    mockSession(),
  ],
) {
  const sessionRepository = fakeRepository<'iam_session'>({
    findByIdOrThrow: session,
    updateById: session,
    updateMany: written,
  })

  return {
    revokeSessions: new RevokeSessionsUseCase(sessionRepository, fixedClock(NOW), publisherService),
    sessionRepository,
  }
}

describe('RevokeSessionsUseCase', () => {
  it('signs out the live session the refresh token, current or just replaced, belongs to', async () => {
    const { revokeSessions: revoke, sessionRepository } = revokeSessions()

    await expect(
      revoke.execute({
        refresh_token_hash: 'current-hash',
      }, SYSTEM),
    ).resolves.toEqual({
      revoked: 2,
    })

    const [argument] =
      vi.mocked(sessionRepository.updateMany).mock.calls[0] ?? []

    expect(argument?.data).toEqual({
      ...revoked,
      revoke_reason: 'sign_out',
    })
    expect(readQuery(argument).where).toEqual({
      and: [
        {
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
      SessionRevoked,
      expect.objectContaining({
        session_id: 'ses_00UTbTz3Q02vbMIZo4Vbukdc',
      }),
    )
  })

  it('signs out the current session from the session list', async () => {
    const { revokeSessions: revoke, sessionRepository } = revokeSessions()

    await expect(
      revoke.execute({
        current_session_id: SESSION_ID,
        session_id: SESSION_ID,
        user_id: ANA,
      }, SYSTEM),
    ).resolves.toEqual({
      revoked: 1,
    })

    const notFound = vi.mocked(sessionRepository.findByIdOrThrow).mock
      .calls[0]?.[1] as () => Error
    const [argument] =
      vi.mocked(sessionRepository.updateMany).mock.calls[0] ?? []

    expect(argument?.data).toEqual({
      ...revoked,
      revoke_reason: 'sign_out',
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
    expect(notFound()).toBeInstanceOf(iamExceptions.sessionNotFound)
    expect(publisherService.publish).toHaveBeenLastCalledWith(
      SessionRevoked,
      expect.objectContaining({
        session_id: 'ses_00UTbTz3Q02vbMIZo4Vbukdc',
      }),
    )
  })

  it('signs out another of the person’s sessions as signed out elsewhere', async () => {
    const { revokeSessions: revoke, sessionRepository } = revokeSessions()

    await revoke.execute({
      current_session_id: OTHER,
      session_id: SESSION_ID,
      user_id: ANA,
    }, SYSTEM)

    const [argument] =
      vi.mocked(sessionRepository.updateMany).mock.calls[0] ?? []

    expect(argument?.data).toEqual({
      ...revoked,
      revoke_reason: 'signed_out_elsewhere',
    })
  })

  it('answers not found, publishing nothing, when another request revoked the session after it was read', async () => {
    vi.mocked(publisherService.publish).mockClear()

    const { revokeSessions: revoke, sessionRepository } = revokeSessions(
      mockSession(),
      [],
    )

    await expect(
      revoke.execute({
        current_session_id: OTHER,
        session_id: SESSION_ID,
        user_id: ANA,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.sessionNotFound)
    expect(sessionRepository.updateMany).toHaveBeenCalledTimes(1)
    expect(publisherService.publish).not.toHaveBeenCalled()
  })

  it('publishes nothing when the sign-out finds its session already revoked by another request', async () => {
    vi.mocked(publisherService.publish).mockClear()

    const { revokeSessions: revoke } = revokeSessions(mockSession(), [])

    await expect(
      revoke.execute({
        refresh_token_hash: 'current-hash',
      }, SYSTEM),
    ).resolves.toEqual({
      revoked: 0,
    })
    expect(publisherService.publish).not.toHaveBeenCalled()
  })

  it('answers not found for a session of someone else, and revokes nothing', async () => {
    const { revokeSessions: revoke, sessionRepository } = revokeSessions()

    await expect(
      revoke.execute({
        session_id: SESSION_ID,
        user_id: 'usr_00UTbTGAj02vptbQdLyYx7Ob',
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.sessionNotFound)
    expect(sessionRepository.updateMany).not.toHaveBeenCalled()
  })

  it('answers not found for a session already ended', async () => {
    const { revokeSessions: revoke, sessionRepository } = revokeSessions(
      mockSession({
        expires_at: NOW,
      }),
    )

    await expect(
      revoke.execute({
        session_id: SESSION_ID,
        user_id: ANA,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.sessionNotFound)
    expect(sessionRepository.updateMany).not.toHaveBeenCalled()
  })

  it('ends every other live session of the person, keeping the one asked', async () => {
    const { revokeSessions: revoke, sessionRepository } = revokeSessions()

    await expect(
      revoke.execute({
        keep_session_id: SESSION_ID,
        reason: 'signed_out_elsewhere',
        user_id: ANA,
      }, SYSTEM),
    ).resolves.toEqual({
      revoked: 2,
    })

    const [argument] =
      vi.mocked(sessionRepository.updateMany).mock.calls[0] ?? []

    expect(argument?.data).toEqual({
      ...revoked,
      revoke_reason: 'signed_out_elsewhere',
    })
    expect(readQuery(argument).where).toEqual({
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
          ne: [
            'session_id',
            SESSION_ID,
          ],
        },
      ],
    })
    expect(publisherService.publish).toHaveBeenLastCalledWith(
      SessionRevoked,
      expect.objectContaining({
        session_id: 'ses_00UTbTz3Q02vbMIZo4Vbukdc',
      }),
    )
  })

// turystack:if sign_in_password
  it('ends every live session of the person on a password reset', async () => {
// turystack:else
  it('ends every live session of the person when they sign out elsewhere', async () => {
// turystack:end
    const { revokeSessions: revoke, sessionRepository } = revokeSessions()

    await revoke.execute({
// turystack:if sign_in_password
      reason: 'password_changed',
// turystack:else
      reason: 'signed_out_elsewhere',
// turystack:end
      user_id: ANA,
    }, SYSTEM)

    const [argument] =
      vi.mocked(sessionRepository.updateMany).mock.calls[0] ?? []

    expect(argument?.data).toMatchObject({
// turystack:if sign_in_password
      revoke_reason: 'password_changed',
// turystack:else
      revoke_reason: 'signed_out_elsewhere',
// turystack:end
    })
    expect(readQuery(argument).where).toEqual({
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
  })
})

describe('RevokeSessionsUseCase, on the database', () => {
  const DAY = 86_400_000

  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      RevokeSessionsUseCase,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    tables: iamTables,
  })

  let database: DatabaseCase
  let revokeSessions: RevokeSessionsUseCase

  async function person(email: string) {
    return database.repository('iam_user').insert({
      ...mockUserContacts(email),
      name: email.split('@')[0] ?? email,
    }, SYSTEM)
  }

  function now() {
    return database.get(ClockService).now().getTime()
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
      status: scope.status ?? 'active',
      user_id: userId,
// turystack:if workspaces
      workspace_id: scope.workspace_id ?? null,
// turystack:end
    }, SYSTEM)
  }

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    revokeSessions = database.get(RevokeSessionsUseCase)
  })

  databaseTest('signs out the session a just-replaced refresh token still names', async () => {
    const ana = await person('ana@acme.test')
    const session = await opened(ana.user_id, 'current-token')

    await database.repository('iam_session').updateById(session.session_id, {
      previous_refresh_token_hash: 'replaced-token',
    }, SYSTEM)

    const { revoked } = await revokeSessions.execute({
      refresh_token_hash: 'replaced-token' as RefreshTokenHash,
    }, SYSTEM)

    expect(revoked).toBe(1)
    expect(
      await database.repository('iam_session').findById(session.session_id, SYSTEM),
    ).toMatchObject({
      revoke_reason: 'sign_out',
      status: 'revoked',
    })
  })

  databaseTest('signs out only a session of the client that asked', async () => {
    const ana = await person('ana@acme.test')
    const session = await opened(ana.user_id, 'current-token')
    const signOut = {
      refresh_token_hash: 'current-token' as RefreshTokenHash,
    }

    await expect(
      revokeSessions.execute({
        ...signOut,
        client: 'backoffice',
      }, SYSTEM),
    ).resolves.toEqual({
      revoked: 0,
    })
    expect(
      await database.repository('iam_session').findById(session.session_id, SYSTEM),
    ).toMatchObject({
      status: 'active',
    })
    await expect(
      revokeSessions.execute({
        ...signOut,
        client: 'console',
      }, SYSTEM),
    ).resolves.toEqual({
      revoked: 1,
    })
  })

  databaseTest('signs out the session an access token names, only for the client that asked', async () => {
    const ana = await person('ana@acme.test')
    const session = await opened(ana.user_id, 'current-token')
    const other = await opened(ana.user_id, 'other-token')
    const signOut = {
      access_token_session_id: session.session_id,
    }

    await expect(
      revokeSessions.execute({
        ...signOut,
        client: 'backoffice',
      }, SYSTEM),
    ).resolves.toEqual({
      revoked: 0,
    })
    await expect(
      revokeSessions.execute({
        ...signOut,
        client: 'console',
      }, SYSTEM),
    ).resolves.toEqual({
      revoked: 1,
    })
    expect(
      await database.repository('iam_session').findById(session.session_id, SYSTEM),
    ).toMatchObject({
      revoke_reason: 'sign_out',
      status: 'revoked',
    })
    expect(
      await database.repository('iam_session').findById(other.session_id, SYSTEM),
    ).toMatchObject({
      status: 'active',
    })
  })

  databaseTest('revokes every live session of the person but the one kept, and nobody else’s', async () => {
    const ana = await person('ana@acme.test')
    const bia = await person('bia@acme.test')
    const kept = await opened(ana.user_id, 'kept')
    const other = await opened(ana.user_id, 'other')
    const someoneElse = await opened(bia.user_id, 'someone-else')

    const { revoked } = await revokeSessions.execute({
      keep_session_id: kept.session_id,
// turystack:if sign_in_password
      reason: 'password_changed',
// turystack:else
      reason: 'signed_out_elsewhere',
// turystack:end
      user_id: ana.user_id,
    }, SYSTEM)

    const statusOf = async (sessionId: PrefixedId<'ses'>) =>
      (await database.repository('iam_session').findById(sessionId, SYSTEM))?.status

    expect(revoked).toBe(1)
    expect(await statusOf(kept.session_id)).toBe('active')
    expect(await statusOf(other.session_id)).toBe('revoked')
    expect(await statusOf(someoneElse.session_id)).toBe('active')
  })

  databaseTest('keeps the reason of the revocation that won the race: a session revoked after the read is not rewritten', {
    meta: {
      committed: true,
    },
  }, async () => {
    const ana = await person('ana@acme.test')
    const session = await opened(ana.user_id, 'current-token')
    const sessions = database.repository('iam_session')
    const findByIdOrThrow = sessions.findByIdOrThrow.bind(sessions)
    const read = vi
      .spyOn(sessions, 'findByIdOrThrow')
      .mockImplementationOnce(async (id, notFound, options) => {
        const found = await findByIdOrThrow(id, notFound, options)

        await outsideTransaction(() =>
          revokeSessions.execute({
// turystack:if sign_in_password
            reason: 'password_changed',
// turystack:else
            reason: 'signed_out_elsewhere',
// turystack:end
            user_id: ana.user_id,
          }, SYSTEM),
        )

        return found
      })
    const publish = vi.spyOn(database.get(PublisherService), 'publish')

    publish.mockClear()

    await expect(
      revokeSessions.execute({
        session_id: session.session_id,
        user_id: ana.user_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.sessionNotFound)

    expect(read).toHaveBeenCalledTimes(1)
    expect(await sessions.findById(session.session_id, SYSTEM)).toMatchObject({
// turystack:if sign_in_password
      revoke_reason: 'password_changed',
// turystack:else
      revoke_reason: 'signed_out_elsewhere',
// turystack:end
      status: 'revoked',
    })
    expect(publish).toHaveBeenCalledTimes(1)
    expect(publish).toHaveBeenCalledWith(
      SessionRevoked,
      expect.objectContaining({
        session_id: session.session_id,
// turystack:if sign_in_password
        revoke_reason: 'password_changed',
// turystack:else
        revoke_reason: 'signed_out_elsewhere',
// turystack:end
      }),
    )

    read.mockRestore()
    publish.mockRestore()
  })

  databaseTest('revokes nothing and publishes nothing when the sign-out arrives after another revocation', async () => {
    const ana = await person('ana@acme.test')
    const session = await opened(ana.user_id, 'current-token')

    await revokeSessions.execute({
// turystack:if sign_in_password
      reason: 'password_changed',
// turystack:else
      reason: 'signed_out_elsewhere',
// turystack:end
      user_id: ana.user_id,
    }, SYSTEM)

    const publish = vi.spyOn(database.get(PublisherService), 'publish')

    publish.mockClear()
    const { revoked } = await revokeSessions.execute({
      refresh_token_hash: 'current-token' as RefreshTokenHash,
    }, SYSTEM)

    expect(revoked).toBe(0)
    expect(publish).not.toHaveBeenCalled()
    expect(
      await database.repository('iam_session').findById(session.session_id, SYSTEM),
    ).toMatchObject({
// turystack:if sign_in_password
      revoke_reason: 'password_changed',
// turystack:else
      revoke_reason: 'signed_out_elsewhere',
// turystack:end
      status: 'revoked',
    })

    publish.mockRestore()
  })
})
