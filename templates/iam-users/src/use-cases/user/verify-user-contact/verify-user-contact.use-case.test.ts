// turystack:file-if contact_claim
import { ContextModule, systemReader } from '@turystack/nestjs-context'
import { fixedClock } from '@turystack/nestjs-context/testing'
import { fakeRepository } from '@turystack/nestjs-database/testing'
import type { PublisherService } from '@turystack/nestjs-events/publisher'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { withDatabase } from '@turystack/nestjs-testing/database'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  mockUser,
  mockUserContacts,
  type User,
// turystack:if email_proof
  UserEmailVerified,
// turystack:end
// turystack:if phone_proof
  UserPhoneVerified,
// turystack:end
} from '@/entities/user/index.js'
import { VerifyUserContactUseCase } from '@/use-cases/user/verify-user-contact/index.js'

import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { iamTables } from '@/database.tables.js'

const SYSTEM = {
  reader: systemReader(),
}

const NOW = new Date('2026-09-07T09:41:00.000Z')

const publisherService = {
  publish: vi.fn(),
} as unknown as PublisherService

function verifyUserContactOf(user: User) {
  const userRepository = fakeRepository<'iam_user'>({
    findByIdOrThrow: user,
    updateById: user,
  })

  return {
    userRepository,
    verifyUserContact: new VerifyUserContactUseCase(
      userRepository,
      fixedClock(NOW),
      publisherService,
    ),
  }
}

describe('VerifyUserContactUseCase', () => {
  beforeEach(() => {
    vi.mocked(publisherService.publish).mockClear()
  })

// turystack:if email_proof
  it('stamps the address as proved now', async () => {
    const user = mockUser({
      email_verified_at: null,
    })
    const { userRepository, verifyUserContact } = verifyUserContactOf(user)

    await verifyUserContact.execute({
// turystack:if phone_proof
      channel: 'email',
// turystack:end
      user_id: user.user_id,
    }, SYSTEM)

    expect(userRepository.updateById).toHaveBeenCalledWith(user.user_id, {
      email_verified_at: NOW,
    }, SYSTEM)
    expect(publisherService.publish).toHaveBeenCalledWith(
      UserEmailVerified,
      expect.objectContaining({
        identifier: 'usr_00UTbTGAj02vptbQdLyYx7M8#2026-09-01T14:20:02.000Z',
      }),
    )
  })

  it('changes nothing once the address is proved', async () => {
    const user = mockUser({
      email_verified_at: NOW,
    })
    const { userRepository, verifyUserContact } = verifyUserContactOf(user)

    await expect(
      verifyUserContact.execute({
// turystack:if phone_proof
        channel: 'email',
// turystack:end
        user_id: user.user_id,
      }, SYSTEM),
    ).resolves.toBe(user)
    expect(userRepository.updateById).not.toHaveBeenCalled()
    expect(publisherService.publish).not.toHaveBeenCalled()
  })
// turystack:end
// turystack:if email_proof && phone_proof

// turystack:end
// turystack:if phone_proof
  it('stamps the number as proved now', async () => {
    const user = mockUser({
      phone_verified_at: null,
    })
    const { userRepository, verifyUserContact } = verifyUserContactOf(user)

    await verifyUserContact.execute({
// turystack:if email_proof
      channel: 'phone',
// turystack:end
      user_id: user.user_id,
    }, SYSTEM)

    expect(userRepository.updateById).toHaveBeenCalledWith(user.user_id, {
      phone_verified_at: NOW,
    }, SYSTEM)
    expect(publisherService.publish).toHaveBeenCalledWith(
      UserPhoneVerified,
      expect.objectContaining({
        identifier: 'usr_00UTbTGAj02vptbQdLyYx7M8#2026-09-01T14:20:02.000Z',
      }),
    )
  })

  it('changes nothing once the number is proved', async () => {
    const user = mockUser({
      phone_verified_at: NOW,
    })
    const { userRepository, verifyUserContact } = verifyUserContactOf(user)

    await expect(
      verifyUserContact.execute({
// turystack:if email_proof
        channel: 'phone',
// turystack:end
        user_id: user.user_id,
      }, SYSTEM),
    ).resolves.toBe(user)
    expect(userRepository.updateById).not.toHaveBeenCalled()
    expect(publisherService.publish).not.toHaveBeenCalled()
  })
// turystack:end
})

describe('VerifyUserContactUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      VerifyUserContactUseCase,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    tables: iamTables,
  })

// turystack:if email_proof
  databaseTest('keeps the address proved from the first time, and only then', async ({ database }) => {
    const userRepository = database.repository('iam_user')
    const created = await userRepository.insert({
      ...mockUserContacts('bia@acme.test'),
      email_verified_at: null,
      name: 'Bia Souza',
    }, SYSTEM)
    const verifyUserContact = database.get(VerifyUserContactUseCase)
    const input = {
// turystack:if phone_proof
      channel: 'email' as const,
// turystack:end
      user_id: created.user_id,
    }
    const verified = await verifyUserContact.execute(input, SYSTEM)
    const again = await verifyUserContact.execute(input, SYSTEM)
    const stored = await userRepository.findById(created.user_id, SYSTEM)

    expect(verified.email_verified_at).toBeInstanceOf(Date)
    expect(again.email_verified_at).toEqual(verified.email_verified_at)
    expect(stored?.email_verified_at).toEqual(verified.email_verified_at)
  })
// turystack:end
// turystack:if email_proof && phone_proof

// turystack:end
// turystack:if phone_proof
  databaseTest('keeps the number proved from the first time, and only then', async ({ database }) => {
    const userRepository = database.repository('iam_user')
    const created = await userRepository.insert({
      ...mockUserContacts('bia@acme.test'),
      phone_verified_at: null,
      name: 'Bia Souza',
    }, SYSTEM)
    const verifyUserContact = database.get(VerifyUserContactUseCase)
    const input = {
// turystack:if email_proof
      channel: 'phone' as const,
// turystack:end
      user_id: created.user_id,
    }
    const verified = await verifyUserContact.execute(input, SYSTEM)
    const again = await verifyUserContact.execute(input, SYSTEM)
    const stored = await userRepository.findById(created.user_id, SYSTEM)

    expect(verified.phone_verified_at).toBeInstanceOf(Date)
    expect(again.phone_verified_at).toEqual(verified.phone_verified_at)
    expect(stored?.phone_verified_at).toEqual(verified.phone_verified_at)
  })
// turystack:end
})
