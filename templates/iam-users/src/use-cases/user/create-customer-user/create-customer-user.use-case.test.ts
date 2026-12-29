// turystack:file-if customer_by_team
import { ContextModule, systemReader } from '@turystack/nestjs-context'
import { fakeRepository } from '@turystack/nestjs-database/testing'
import type { PublisherService } from '@turystack/nestjs-events/publisher'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { NotificationService } from '@turystack/nestjs-notifications'
import { withDatabase } from '@turystack/nestjs-testing/database'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { iamExceptions } from '@/support/iam.exceptions.js'

import {
  DEFAULT_TIME_ZONE,
  mockUser,
  mockUserContacts,
  UserCreated,
} from '@/entities/user/index.js'
import { customerAccountTopic } from '@/notifications/customer-account.topic.js'
import { CreateCustomerUserUseCase } from '@/use-cases/user/create-customer-user/index.js'

import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { iamTables } from '@/database.tables.js'

const SYSTEM = {
  reader: systemReader(),
}

const publisherService = {
  publish: vi.fn(),
} as unknown as PublisherService

const notificationService = {
  send: vi.fn(),
} as unknown as NotificationService

const bia = {
  ...mockUserContacts('bia@acme.test'),
  locale: 'pt-br',
  name: 'Bia Souza',
}

function createCustomerUserOf() {
  const user = mockUser()
  const userRepository = fakeRepository<'iam_user'>({
    exists: false,
    insert: user,
  })

  return {
    createCustomerUser: new CreateCustomerUserUseCase(
      userRepository,
      notificationService,
      publisherService,
    ),
    user,
    userRepository,
  }
}

describe('CreateCustomerUserUseCase', () => {
  beforeEach(() => {
    vi.mocked(publisherService.publish).mockClear()
    vi.mocked(notificationService.send).mockClear()
  })

  it('opens the account with nothing proved', async () => {
    const { createCustomerUser, user, userRepository } = createCustomerUserOf()

    await expect(
      createCustomerUser.execute({
        ...bia,
// turystack:if email_required
        email: ' BIA@acme.test ',
// turystack:end
      }, SYSTEM),
    ).resolves.toBe(user)

    // Neither a password nor the proof of a contact is written.
    expect(userRepository.insert).toHaveBeenCalledWith({
      ...bia,
      time_zone: DEFAULT_TIME_ZONE,
    }, SYSTEM)
    expect(publisherService.publish).toHaveBeenCalledWith(UserCreated, user)
  })

  it('tells the person of the account', async () => {
    const { createCustomerUser, user } = createCustomerUserOf()

    await createCustomerUser.execute(bia, SYSTEM)

    expect(notificationService.send).toHaveBeenCalledWith(customerAccountTopic, {
      identifier: user.user_id,
      payload: {
        user_id: user.user_id,
      },
      recipient_contacts: [
        {
// turystack:if customer_notice_email
          email: bia.email,
// turystack:else
          phone: bia.phone,
// turystack:end
          locale: 'pt-br',
        },
      ],
    })
  })
// turystack:if email_required

  it('refuses an address another account holds, and writes nothing', async () => {
    const { createCustomerUser, userRepository } = createCustomerUserOf()

    vi.mocked(userRepository.exists).mockResolvedValueOnce(true)

    await expect(createCustomerUser.execute(bia, SYSTEM)).rejects.toThrow(
      iamExceptions.emailTaken,
    )
    expect(userRepository.insert).not.toHaveBeenCalled()
    expect(notificationService.send).not.toHaveBeenCalled()
  })
// turystack:end
// turystack:if phone_required

  it('refuses a number another account holds, and writes nothing', async () => {
    const { createCustomerUser, userRepository } = createCustomerUserOf()

// turystack:if email_required
    vi.mocked(userRepository.exists)
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(true)
// turystack:else
    vi.mocked(userRepository.exists).mockResolvedValueOnce(true)
// turystack:end

    await expect(createCustomerUser.execute(bia, SYSTEM)).rejects.toThrow(
      iamExceptions.phoneTaken,
    )
    expect(userRepository.insert).not.toHaveBeenCalled()
    expect(notificationService.send).not.toHaveBeenCalled()
  })
// turystack:end
})

describe('CreateCustomerUserUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      CreateCustomerUserUseCase,
      {
        provide: NotificationService,
        useValue: notificationService,
      },
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    tables: iamTables,
  })

  databaseTest('opens the account with no password and nothing proved, once for its contact', async ({ database }) => {
    const createCustomerUser = database.get(CreateCustomerUserUseCase)
    const userCreated = await createCustomerUser.execute(bia, SYSTEM)
    const stored = await database.repository('iam_user').findById(userCreated.user_id, SYSTEM)

    expect(stored).toMatchObject({
// turystack:if email
      email_verified_at: null,
// turystack:end
      name: 'Bia Souza',
// turystack:if sign_in_password
      password_hash: null,
// turystack:end
// turystack:if phone
      phone_verified_at: null,
// turystack:end
    })
    await expect(createCustomerUser.execute(bia, SYSTEM)).rejects.toThrow(
// turystack:if email_required
      iamExceptions.emailTaken,
// turystack:else
      iamExceptions.phoneTaken,
// turystack:end
    )
  })

  databaseTest('refuses the contact a removed account still holds', async ({ database }) => {
    const createCustomerUser = database.get(CreateCustomerUserUseCase)
    const userCreated = await createCustomerUser.execute(bia, SYSTEM)

    await database.repository('iam_user').softDeleteById(userCreated.user_id, SYSTEM)

    await expect(createCustomerUser.execute(bia, SYSTEM)).rejects.toThrow(
// turystack:if email_required
      iamExceptions.emailTaken,
// turystack:else
      iamExceptions.phoneTaken,
// turystack:end
    )
  })
})
