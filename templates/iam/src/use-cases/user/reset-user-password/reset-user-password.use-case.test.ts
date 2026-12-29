// turystack:file-if sign_in_password
import { systemReader } from '@turystack/nestjs-context'
import { describe, expect, it, vi } from 'vitest'
import { ContextModule } from '@turystack/nestjs-context'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { iamTables } from '@/database.tables.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'

import { fixedClock } from '@turystack/nestjs-context/testing'
import { fakeRepository } from '@turystack/nestjs-database/testing'
// turystack:if notice_email
import { NotificationService } from '@turystack/nestjs-notifications'
// turystack:end

import { iamExceptions } from '@/support/iam.exceptions.js'

import {
  mockUser,
  type User,
  UserPasswordChanged,
} from '@/entities/user/index.js'
// turystack:if notice_email
import { passwordChangedTopic } from '@/notifications/password-changed.topic.js'
// turystack:end
import { ResetUserPasswordUseCase } from '@/use-cases/user/reset-user-password/index.js'
import type { PublisherService } from '@turystack/nestjs-events/publisher'
import { mockUserContacts } from '@/entities/user/index.js'

const SYSTEM = {
  reader: systemReader(),
}


const publisherService = {
  publish: vi.fn(),
} as unknown as PublisherService

// turystack:if notice_email
const notificationService = {
  send: vi.fn(),
} as unknown as NotificationService

// turystack:end
const NOW = new Date('2026-09-07T09:41:00.000Z')
// turystack:if email_verification && !sign_up_phone_code
const VERIFIED_BEFORE = new Date('2026-09-02T10:00:00.000Z')
// turystack:end

function replacePassword(user: User) {
  const userRepository = fakeRepository<'iam_user'>({
    findByIdOrThrow: user,
    updateById: user,
  })

  return {
    replacePassword: new ResetUserPasswordUseCase(
      userRepository,
      fixedClock(NOW),
      publisherService,
// turystack:if notice_email
      notificationService,
// turystack:end
    ),
    userRepository,
  }
}

describe('ResetUserPasswordUseCase', () => {
  it('stores the hash of the new password, lifts the lock and verifies the address the code reached', async () => {
    const locked = mockUser({
      failed_sign_in_attempts: 5,
      sign_in_unlocks_at: new Date('2026-09-07T09:50:00.000Z'),
    })
    const { replacePassword: replace, userRepository } =
      replacePassword(locked)

    await replace.execute({
      password: 'N3wSecret!45',
// turystack:if email_verification && !sign_up_phone_code && phone_proof
      proves_email: true,
// turystack:end
      user_id: locked.user_id,
    }, SYSTEM)

    const [userId, data] = vi.mocked(userRepository.updateById).mock.calls[0] ?? []
    const stored = mockUser({
      password_hash: data?.password_hash as string,
    })

    expect(userId).toBe(locked.user_id)
    expect(data).toMatchObject({
// turystack:if email_verification && !sign_up_phone_code
      email_verified_at: NOW,
// turystack:end
      failed_sign_in_attempts: 0,
      password_changed_at: NOW,
      sign_in_unlocks_at: null,
    })
    expect(data?.password_hash).not.toContain('N3wSecret!45')
    await expect(stored.verifyCredential('N3wSecret!45')).resolves.toBe(true)
    expect(publisherService.publish).toHaveBeenCalledWith(
      UserPasswordChanged,
      expect.objectContaining({
        identifier: 'usr_00UTbTGAj02vptbQdLyYx7M8#2026-09-01T14:20:02.000Z',
      }),
    )
// turystack:if notice_email
    expect(notificationService.send).toHaveBeenCalledExactlyOnceWith(
      passwordChangedTopic,
      {
        identifier: 'usr_00UTbTGAj02vptbQdLyYx7M8#2026-09-01T14:20:02.000Z',
        payload: {
          user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
        },
        recipient_user_ids: [
          'usr_00UTbTGAj02vptbQdLyYx7M8',
        ],
      },
    )
// turystack:end
  })

// turystack:if email_verification && !sign_up_phone_code
  it('keeps the first verification of an address already verified', async () => {
    const verified = mockUser({
      email_verified_at: VERIFIED_BEFORE,
    })
    const { replacePassword: replace, userRepository } =
      replacePassword(verified)

    await replace.execute({
      password: 'N3wSecret!45',
// turystack:if email_verification && !sign_up_phone_code && phone_proof
      proves_email: true,
// turystack:end
      user_id: verified.user_id,
    }, SYSTEM)

    expect(
      vi.mocked(userRepository.updateById).mock.calls[0]?.[1],
    ).toMatchObject({
      email_verified_at: VERIFIED_BEFORE,
    })
  })

// turystack:end
// turystack:if email_verification && !sign_up_phone_code && phone_proof
  it('verifies no address by a code that reached the phone', async () => {
    const ana = mockUser()
    const { replacePassword: replace, userRepository } = replacePassword(ana)

    await replace.execute({
      password: 'N3wSecret!45',
      proves_email: false,
      user_id: ana.user_id,
    }, SYSTEM)

    expect(
      vi.mocked(userRepository.updateById).mock.calls[0]?.[1],
    ).toMatchObject({
      email_verified_at: null,
    })
  })

// turystack:end
  it('refuses an id with no account, and changes nothing', async () => {
    const userRepository = fakeRepository<'iam_user'>({
      findByIdOrThrow: vi.fn(async (_id: unknown, notFound: () => Error) => {
        throw notFound()
      }),
      updateById: undefined,
    })

    await expect(
      new ResetUserPasswordUseCase(
      userRepository,
      fixedClock(NOW),
      publisherService,
// turystack:if notice_email
      notificationService,
// turystack:end
    ).execute({
        password: 'N3wSecret!45',
// turystack:if email_verification && !sign_up_phone_code && phone_proof
        proves_email: true,
// turystack:end
        user_id: 'usr_00UTbTGAj02vptbQdLyYx7QF',
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.userNotFound)
    expect(userRepository.updateById).not.toHaveBeenCalled()
  })
})

describe('ResetUserPasswordUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      ResetUserPasswordUseCase,
// turystack:if notice_email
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
  let resetUserPassword: ResetUserPasswordUseCase

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    resetUserPassword = database.get(ResetUserPasswordUseCase)
  })

  databaseTest('stores the new password and lifts the sign-in lock the failed attempts set', async () => {
    const ana = await database.repository('iam_user').insert({
      ...mockUserContacts('ana@acme.test'),
      failed_sign_in_attempts: 5,
      name: 'Ana Ribeiro',
      sign_in_unlocks_at: new Date('2100-01-01T00:00:00.000Z'),
    }, SYSTEM)

    await resetUserPassword.execute({
      password: 'next-password-22',
// turystack:if email_verification && !sign_up_phone_code && phone_proof
      proves_email: true,
// turystack:end
      user_id: ana.user_id,
    }, SYSTEM)

    const stored = await database.repository('iam_user').findById(ana.user_id, SYSTEM)

    expect(stored).toMatchObject({
// turystack:if email_verification && !sign_up_phone_code
      email_verified_at: expect.any(Date),
// turystack:end
      failed_sign_in_attempts: 0,
      sign_in_unlocks_at: null,
    })
    expect(await stored?.verifyCredential('next-password-22')).toBe(true)
  })
})
