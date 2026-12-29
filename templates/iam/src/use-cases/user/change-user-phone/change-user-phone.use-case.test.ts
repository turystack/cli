// turystack:file-if phone_proof
import { ContextModule, systemReader } from '@turystack/nestjs-context'
import { fixedClock } from '@turystack/nestjs-context/testing'
import { fakeRepository } from '@turystack/nestjs-database/testing'
import type { PublisherService } from '@turystack/nestjs-events/publisher'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
// turystack:if email_proof
import { NotificationService } from '@turystack/nestjs-notifications'
// turystack:end
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { describe, expect, it, vi } from 'vitest'

import { databaseRelations, databaseSchema } from '__SCOPE__/database'

import { iamExceptions } from '@/support/iam.exceptions.js'

import { iamTables } from '@/database.tables.js'
import {
  mockUser,
  mockUserContacts,
  UserPhoneChanged,
} from '@/entities/user/index.js'
// turystack:if email_proof
import { phoneChangedTopic } from '@/notifications/phone-changed.topic.js'
// turystack:end
import { ChangeUserPhoneUseCase } from '@/use-cases/user/change-user-phone/index.js'

const SYSTEM = {
  reader: systemReader(),
}

const NOW = new Date('2026-09-07T09:45:00.000Z')

const ana = mockUser({
// turystack:if email_proof
  email: 'ana@acme.test',
  email_verified_at: new Date('2026-09-01T10:00:00.000Z'),
// turystack:end
  phone: '+5511998877665',
// turystack:if contact_claim
  phone_verified_at: new Date('2026-09-01T10:00:00.000Z'),
// turystack:end
})

function changePhone(user: ReturnType<typeof mockUser> | undefined = ana, taken = false) {
  // The write stamps its own updated_at: the identifiers read it, never the loaded row's.
  const userUpdated = mockUser({
    phone: '+5511987654321',
    phone_verified_at: NOW,
    updated_at: NOW,
  })
  const userRepository = fakeRepository<'iam_user'>({
    exists: taken,
    findByIdOrThrow: user,
    updateById: userUpdated,
  })
// turystack:if email_proof
  const notificationService = {
    send: vi.fn(),
  }
// turystack:end
  const publisherService = {
    publish: vi.fn(),
  }

  return {
    changePhone: new ChangeUserPhoneUseCase(
      userRepository,
      fixedClock(NOW),
// turystack:if email_proof
      notificationService as unknown as NotificationService,
// turystack:end
      publisherService as unknown as PublisherService,
    ),
// turystack:if email_proof
    notificationService,
// turystack:end
    publisherService,
    userRepository,
    userUpdated,
  }
}

const input = {
  phone: '+5511987654321',
  user_id: ana.user_id,
}

describe('ChangeUserPhoneUseCase', () => {
  it('holds the new number, verified now, and announces it', async () => {
    const {
      changePhone: change,
// turystack:if email_proof
      notificationService,
// turystack:end
      publisherService,
      userRepository,
      userUpdated,
    } = changePhone()

    await expect(change.execute(input, SYSTEM)).resolves.toBe(userUpdated)
    expect(userRepository.updateById).toHaveBeenCalledWith(ana.user_id, {
      phone: '+5511987654321',
      phone_verified_at: NOW,
    }, SYSTEM)
    expect(publisherService.publish).toHaveBeenCalledExactlyOnceWith(
      UserPhoneChanged,
      expect.objectContaining({
        identifier: 'usr_00UTbTGAj02vptbQdLyYx7M8#2026-09-07T09:45:00.000Z',
      }),
    )
// turystack:if email_proof
    expect(notificationService.send).toHaveBeenCalledExactlyOnceWith(
      phoneChangedTopic,
      {
        identifier: 'usr_00UTbTGAj02vptbQdLyYx7M8#2026-09-07T09:45:00.000Z',
        payload: {
          phone: '•••• 4321',
        },
        recipient_contacts: [
          {
            email: 'ana@acme.test',
            locale: 'en',
          },
        ],
      },
    )
// turystack:end
  })

// turystack:if email_proof
  it('tells nobody at an address that was never proved', async () => {
    const { changePhone: change, notificationService } = changePhone(
      mockUser({
        email: 'ana@acme.test',
        email_verified_at: null,
      }),
    )

    await change.execute(input, SYSTEM)

    expect(notificationService.send).not.toHaveBeenCalled()
  })

// turystack:end
  it('refuses the number the person already holds, and writes nothing', async () => {
    const { changePhone: change, userRepository } = changePhone()

    await expect(
      change.execute({
        ...input,
        phone: '+5511998877665',
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.phoneUnchanged)
    expect(userRepository.updateById).not.toHaveBeenCalled()
  })
})

describe('ChangeUserPhoneUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      ChangeUserPhoneUseCase,
// turystack:if email_proof
      {
        provide: NotificationService,
        useValue: {
          send: vi.fn(),
        },
      },
// turystack:end
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    tables: iamTables,
  })

  function person(database: DatabaseCase, email: string, phone: string) {
    return database.repository('iam_user').insert({
      ...mockUserContacts(email),
      name: email,
      phone,
    }, SYSTEM)
  }

  databaseTest('refuses a number a removed account still holds', async ({ database }) => {
    const bia = await person(database, 'bia@acme.test', '+5511998877665')
    const removed = await person(database, 'removed@acme.test', '+5511987654321')

    await database.repository('iam_user').softDeleteById(removed.user_id, SYSTEM)

    await expect(
      database.get(ChangeUserPhoneUseCase).execute({
        phone: '+5511987654321',
        user_id: bia.user_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.phoneTaken)
  })
})
