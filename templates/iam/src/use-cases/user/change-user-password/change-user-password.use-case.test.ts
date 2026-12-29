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
  User,
  UserPasswordChanged,
} from '@/entities/user/index.js'
// turystack:if notice_email
import { passwordChangedTopic } from '@/notifications/password-changed.topic.js'
// turystack:end
import { ChangeUserPasswordUseCase } from '@/use-cases/user/change-user-password/index.js'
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

async function withPassword() {
  return mockUser({
    password_hash: await User.hash('Sup3rSecret!23'),
  })
}

function updatePassword(
  user: User,
  written = [
    user,
  ],
) {
  const userRepository = fakeRepository<'iam_user'>({
    findByIdOrThrow: user,
    updateMany: written,
  })

  return {
    updatePassword: new ChangeUserPasswordUseCase(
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

describe('ChangeUserPasswordUseCase', () => {
  it('replaces the password when the current one is right', async () => {
    const ana = await withPassword()
    const { updatePassword: update, userRepository } = updatePassword(ana)

    await update.execute({
      current_password: 'Sup3rSecret!23',
      password: 'N3wSecret!45',
      user_id: ana.user_id,
    }, SYSTEM)

    const [write] = vi.mocked(userRepository.updateMany).mock.calls[0] ?? []
    const data = write?.data
    const stored = mockUser({
      password_hash: data?.password_hash as string,
    })

    expect(data?.password_changed_at).toEqual(NOW)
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

  it.each([
    [
      'a wrong current password',
      'Wr0ngSecret!00',
    ],
    [
      'no current password',
      undefined,
    ],
  ])('refuses %s, and changes nothing', async (_case, currentPassword) => {
    const ana = await withPassword()
    const { updatePassword: update, userRepository } = updatePassword(ana)

    await expect(
      update.execute({
        current_password: currentPassword,
        password: 'N3wSecret!45',
        user_id: ana.user_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.currentPasswordIncorrect)
    expect(userRepository.updateMany).not.toHaveBeenCalled()
  })

  it('refuses when the password changed while the current one was being checked', async () => {
    const ana = await withPassword()
    const { updatePassword: update } = updatePassword(ana, [])

    await expect(
      update.execute({
        current_password: 'Sup3rSecret!23',
        password: 'N3wSecret!45',
        user_id: ana.user_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.currentPasswordIncorrect)
  })

  it('sets a first password on an account that has none, with no current one asked', async () => {
    const passwordless = mockUser()
    const { updatePassword: update, userRepository } = updatePassword(passwordless)

    await update.execute({
      password: 'N3wSecret!45',
      user_id: passwordless.user_id,
    }, SYSTEM)

    expect(userRepository.updateMany).toHaveBeenCalledOnce()
  })

  it('refuses an id with no account', async () => {
    const userRepository = fakeRepository<'iam_user'>({
      findByIdOrThrow: vi.fn(async (_id: unknown, notFound: () => Error) => {
        throw notFound()
      }),
    })

    await expect(
      new ChangeUserPasswordUseCase(
      userRepository,
      fixedClock(NOW),
      publisherService,
// turystack:if notice_email
      notificationService,
// turystack:end
    ).execute({
        password: 'N3wSecret!45',
        user_id: 'usr_00UTbTGAj02vptbQdLyYx7QF',
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.userNotFound)
  })
})

describe('ChangeUserPasswordUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      ChangeUserPasswordUseCase,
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
  let changeUserPassword: ChangeUserPasswordUseCase

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    changeUserPassword = database.get(ChangeUserPasswordUseCase)
  })

  databaseTest('stores the new password’s hash once the current one matches, and keeps it when not', async () => {
    const ana = await database.repository('iam_user').insert({
      ...mockUserContacts('ana@acme.test'),
      name: 'Ana Ribeiro',
      password_hash: await User.hash('current-password-1'),
    }, SYSTEM)

    await expect(
      changeUserPassword.execute({
        current_password: 'not-the-password',
        password: 'next-password-22',
        user_id: ana.user_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.currentPasswordIncorrect)

    await changeUserPassword.execute({
      current_password: 'current-password-1',
      password: 'next-password-22',
      user_id: ana.user_id,
    }, SYSTEM)

    const stored = await database.repository('iam_user').findById(ana.user_id, SYSTEM)

    expect(await stored?.verifyCredential('next-password-22')).toBe(true)
    expect(stored?.password_changed_at).toBeInstanceOf(Date)
  })
})
