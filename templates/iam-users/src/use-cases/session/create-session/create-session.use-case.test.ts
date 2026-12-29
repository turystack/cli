import { systemReader } from '@turystack/nestjs-context'
import { describe, expect, it, vi } from 'vitest'
import { ContextModule } from '@turystack/nestjs-context'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { iamTables } from '@/database.tables.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { ClockService } from '@turystack/nestjs-context'

import { fixedClock } from '@turystack/nestjs-context/testing'
import { fakeRepository } from '@turystack/nestjs-database/testing'
// turystack:if notice
import { NotificationService } from '@turystack/nestjs-notifications'
// turystack:end
// turystack:if notice && !notice_preference
import { userRealtimeChannel } from '@turystack/nestjs-notifications/realtime'
// turystack:end

import type { RefreshTokenHash } from '@/entities/session/index.js'
import {
  mockSession,
  SessionCreated,
} from '@/entities/session/index.js'
import { CreateSessionUseCase } from '@/use-cases/session/create-session/index.js'
import type { PublisherService } from '@turystack/nestjs-events/publisher'
// turystack:if notice
import { newSignInTopic } from '@/notifications/new-sign-in.topic.js'
// turystack:end
import type { CreateSessionInput } from '@/use-cases/session/create-session/create-session.types.js'
import { mockUserContacts } from '@/entities/user/index.js'

const SYSTEM = {
  reader: systemReader(),
}

const publisherService = {
  publish: vi.fn(),
} as unknown as PublisherService
// turystack:if notice

const notificationService = {
  send: vi.fn(),
}
// turystack:end

const NOW = new Date('2026-09-07T09:41:00.000Z')
const CHROME_ON_MAC =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36'

const input: CreateSessionInput = {
  client: 'customer',
  expires_at: new Date('2026-10-07T09:41:00.000Z'),
  ip_address: '189.40.12.77',
  method: '__SESSION_METHOD__',
  refresh_token_hash: 'refresh-hash' as RefreshTokenHash,
  user_agent: CHROME_ON_MAC,
  user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
} as const

function openSession() {
  const sessionRepository = fakeRepository<'iam_session'>({
    insert: mockSession(),
  })

  return {
// turystack:if notice
    openSession: new CreateSessionUseCase(
      sessionRepository,
      fixedClock(NOW),
      publisherService,
      notificationService as unknown as NotificationService,
    ),
// turystack:else
    openSession: new CreateSessionUseCase(sessionRepository, fixedClock(NOW), publisherService),
// turystack:end
    sessionRepository,
  }
}

describe('CreateSessionUseCase', () => {
  it('stores an active session, naming the device from the user agent, used now', async () => {
    const { openSession: open, sessionRepository } = openSession()

    await expect(open.execute(input, SYSTEM)).resolves.toEqual({
      session_id: mockSession().session_id,
    })
    expect(sessionRepository.insert).toHaveBeenCalledWith({
      client: 'customer',
      device: 'Chrome on macOS',
      expires_at: input.expires_at,
      ip_address: '189.40.12.77',
      last_used_at: NOW,
      method: '__SESSION_METHOD__',
      refresh_token_hash: 'refresh-hash',
      status: 'active',
      user_agent: CHROME_ON_MAC,
      user_id: input.user_id,
    }, SYSTEM)
    expect(publisherService.publish).toHaveBeenCalledWith(
      SessionCreated,
      expect.objectContaining({
        session_id: 'ses_00UTbTz3Q02vbMIZo4Vbukdc',
      }),
    )
  })
// turystack:if notice

  it('tells the person a session opened, naming the device', async () => {
    const { openSession: open } = openSession()
    const session = mockSession()

    await open.execute(input, SYSTEM)

    expect(notificationService.send).toHaveBeenLastCalledWith(newSignInTopic, {
// turystack:if !notice_preference
      channel: userRealtimeChannel(session.user_id),
// turystack:end
      identifier: session.session_id,
      payload: {
        client: session.client,
        device: session.device,
        session_id: session.session_id,
      },
// turystack:if notice_preference
      recipient_user_ids: [
        session.user_id,
      ],
// turystack:end
    })
  })
// turystack:end

})

describe('CreateSessionUseCase, on the database', () => {
  const DAY = 86_400_000

  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      CreateSessionUseCase,
// turystack:if notice
      {
        provide: NotificationService,
        useValue: notificationService,
      },
// turystack:end
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    tables: iamTables,
  })

  let database: DatabaseCase
  let createSession: CreateSessionUseCase

  function now() {
    return database.get(ClockService).now().getTime()
  }

  async function person(email: string) {
    return database.repository('iam_user').insert({
      ...mockUserContacts(email),
      name: email.split('@')[0] ?? email,
    }, SYSTEM)
  }

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    createSession = database.get(CreateSessionUseCase)
  })

  databaseTest('stores the active session with its device read from the user agent', async () => {
    const ana = await person('ana@acme.test')

    const scene = await createSession.execute({
      client: 'customer',
      expires_at: new Date(now() + DAY),
      ip_address: '189.40.12.77',
      method: '__SESSION_METHOD__',
      refresh_token_hash: 'ana-refresh' as RefreshTokenHash,
      user_agent:
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0.0.0 Safari/537.36',
      user_id: ana.user_id,
    }, SYSTEM)

    expect(await database.repository('iam_session').findById(scene.session_id, SYSTEM)).toMatchObject({
      refresh_token_hash: 'ana-refresh',
      status: 'active',
      user_id: ana.user_id,
    })
  })

})
