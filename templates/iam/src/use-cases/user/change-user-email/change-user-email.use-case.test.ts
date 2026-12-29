// turystack:file-if email_proof
import { systemReader } from '@turystack/nestjs-context'
import { describe, expect, it, vi } from 'vitest'
import { ContextModule } from '@turystack/nestjs-context'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { iamTables } from '@/database.tables.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'

import { fixedClock } from '@turystack/nestjs-context/testing'
import { fakeRepository } from '@turystack/nestjs-database/testing'
import { NotificationService } from '@turystack/nestjs-notifications'

import { iamExceptions } from '@/support/iam.exceptions.js'

import { emailChangedTopic } from '@/notifications/email-changed.topic.js'
import {
  mockUser,
  UserEmailChanged,
} from '@/entities/user/index.js'
import { ChangeUserEmailUseCase } from '@/use-cases/user/change-user-email/index.js'
import type { PublisherService } from '@turystack/nestjs-events/publisher'
import type { ChangeUserEmailInput } from '@/use-cases/user/change-user-email/change-user-email.types.js'
import { mockUserContacts } from '@/entities/user/index.js'

const SYSTEM = {
  reader: systemReader(),
}


const publisherService = {
  publish: vi.fn(),
} as unknown as PublisherService

const NOW = new Date('2026-09-07T09:45:00.000Z')

function changeEmail({
  taken = false,
  user = mockUser({
    email: 'ana@acme.test',
    email_verified_at: new Date('2026-09-01T10:00:00.000Z'),
  }),
}: {
  taken?: boolean
  user?: ReturnType<typeof mockUser> | null
} = {}) {
  // The write stamps its own updated_at: the identifiers read it, never the loaded row's.
  const changed = mockUser({
    email: 'ana.nova@acme.test',
    email_verified_at: NOW,
    updated_at: NOW,
  })
  const userRepository = fakeRepository<'iam_user'>({
    exists: taken,
    findByIdOrThrow: async (_id: unknown, notFound: () => Error) => {
      if (!user) {
        throw notFound()
      }

      return user
    },
    updateById: changed,
  })
  const notificationService = {
    send: vi.fn().mockResolvedValue(undefined),
  }

  return {
    changeEmail: new ChangeUserEmailUseCase(
      userRepository,
      fixedClock(NOW),
      notificationService as unknown as NotificationService,
      publisherService,
    ),
    changed,
    notificationService,
    userRepository,
  }
}

const input: ChangeUserEmailInput = {
  email: ' Ana.Nova@acme.test',
  user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
}

describe('ChangeUserEmailUseCase', () => {
  it('holds the new address, verified now, and tells the address left and the new one', async () => {
    const {
      changeEmail: change,
      changed,
      notificationService,
      userRepository,
    } = changeEmail()

    await expect(change.execute(input, SYSTEM)).resolves.toBe(changed)
    expect(userRepository.updateById).toHaveBeenCalledWith(input.user_id, {
      email: 'ana.nova@acme.test',
      email_verified_at: NOW,
    }, SYSTEM)
    expect(notificationService.send.mock.calls).toEqual([
      [
        emailChangedTopic,
        {
          identifier: 'usr_00UTbTGAj02vptbQdLyYx7M8#2026-09-07T09:45:00.000Z',
          payload: {
            email: 'ana.nova@acme.test',
          },
          recipient_contacts: [
            {
              email: 'ana@acme.test',
              locale: 'en',
            },
            {
              email: 'ana.nova@acme.test',
              locale: 'en',
            },
          ],
        },
      ],
    ])
    expect(publisherService.publish).toHaveBeenCalledWith(
      UserEmailChanged,
      expect.objectContaining({
        identifier: 'usr_00UTbTGAj02vptbQdLyYx7M8#2026-09-07T09:45:00.000Z',
      }),
    )
  })

// turystack:if email_required
  it('tells only the new address when the one left was never proved', async () => {
    const { changeEmail: change, notificationService } = changeEmail({
      user: mockUser({
        email: 'ana@acme.test',
        email_verified_at: null,
      }),
    })

    await change.execute(input, SYSTEM)

    expect(notificationService.send).toHaveBeenCalledExactlyOnceWith(
      emailChangedTopic,
      expect.objectContaining({
        recipient_contacts: [
          {
            email: 'ana.nova@acme.test',
            locale: 'en',
          },
        ],
      }),
    )
  })

// turystack:end
  it('refuses an address another account holds, removed accounts included, and writes nothing', async () => {
    const {
      changeEmail: change,
      notificationService,
      userRepository,
    } = changeEmail({
      taken: true,
    })

    await expect(change.execute(input, SYSTEM)).rejects.toThrow(
      iamExceptions.emailTaken,
    )
    expect(userRepository.exists).toHaveBeenCalledWith(
      expect.objectContaining({
        withDeleted: true,
      }),
    )
    expect(userRepository.updateById).not.toHaveBeenCalled()
    expect(notificationService.send).not.toHaveBeenCalled()
  })

  it('refuses the address the person already holds', async () => {
    const { changeEmail: change, userRepository } = changeEmail()

    await expect(
      change.execute({
        ...input,
        email: 'ANA@acme.test',
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.emailUnchanged)
    expect(userRepository.updateById).not.toHaveBeenCalled()
  })

  it('refuses a person who no longer exists', async () => {
    const { changeEmail: change } = changeEmail({
      user: null,
    })

    await expect(change.execute(input, SYSTEM)).rejects.toThrow(
      iamExceptions.userNotFound,
    )
  })
})

describe('ChangeUserEmailUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      ChangeUserEmailUseCase,
      {
        provide: NotificationService,
        useValue: {
          send: vi.fn().mockResolvedValue(undefined),
        },
      },
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    tables: iamTables,
  })

  let database: DatabaseCase
  let changeUserEmail: ChangeUserEmailUseCase

  async function person(email: string) {
    return database.repository('iam_user').insert({
      ...mockUserContacts(email),
      email,
      email_verified_at: NOW,
      name: email.split('@')[0] ?? email,
    }, SYSTEM)
  }

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    changeUserEmail = database.get(ChangeUserEmailUseCase)
  })

  databaseTest('stores the new address, normalized and verified', async () => {
    const ana = await person('ana@acme.test')

    await changeUserEmail.execute({
      email: ' Ana.Ribeiro@Acme.test ',
      user_id: ana.user_id,
    }, SYSTEM)

    expect(await database.repository('iam_user').findById(ana.user_id, SYSTEM)).toMatchObject({
      email: 'ana.ribeiro@acme.test',
      email_verified_at: expect.any(Date),
    })
  })

  databaseTest('refuses an address a removed account still holds', async () => {
    const ana = await person('ana@acme.test')
    const gone = await person('bia@acme.test')

    await database.repository('iam_user').softDeleteById(gone.user_id, SYSTEM)

    await expect(
      changeUserEmail.execute({
        email: 'bia@acme.test',
        user_id: ana.user_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.emailTaken)
  })
})
