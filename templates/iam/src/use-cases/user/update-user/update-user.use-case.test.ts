import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { trackEntity } from '@turystack/entity'
import { ContextModule } from '@turystack/nestjs-context'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { iamTables } from '@/database.tables.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'

// turystack:if phone && !phone_proof
import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'
// turystack:else
import { fakeRepository } from '@turystack/nestjs-database/testing'
// turystack:end

import { iamExceptions } from '@/support/iam.exceptions.js'

import {
  mockUser,
  type User,
  UserUpdated,
} from '@/entities/user/index.js'
import { UpdateUserUseCase } from '@/use-cases/user/update-user/index.js'
import type { PublisherService } from '@turystack/nestjs-events/publisher'
import { mockUserContacts } from '@/entities/user/index.js'

const SYSTEM = {
  reader: systemReader(),
}


const publisherService = {
  publish: vi.fn(),
} as unknown as PublisherService

const USER_ID: PrefixedId<'usr'> = 'usr_00UTbTGAj02vptbQdLyYx7M8'

function updateProfile(contactTaken = false) {
  const userRepository = fakeRepository<'iam_user'>({
    exists: contactTaken,
    findByIdOrThrow: trackEntity(mockUser()),
    update: vi.fn(async (user: User) => user),
  })

  return {
    updateProfile: new UpdateUserUseCase(userRepository, publisherService),
    userRepository,
  }
}

describe('UpdateUserUseCase', () => {
  beforeEach(() => {
    vi.mocked(publisherService.publish).mockClear()
  })

  it('writes only the fields sent, and announces each with what it was', async () => {
    const { updateProfile: update, userRepository } = updateProfile()

    const user = await update.execute({
      name: 'Ana Rocha',
      user_id: USER_ID,
    }, SYSTEM)

    const notFound = vi.mocked(userRepository.findByIdOrThrow).mock
      .calls[0]?.[1] as () => Error

    expect(notFound()).toBeInstanceOf(iamExceptions.userNotFound)
    expect(userRepository.exists).not.toHaveBeenCalled()
    expect(userRepository.update).toHaveBeenCalledWith(user, SYSTEM)
    expect(publisherService.publish).toHaveBeenCalledWith(
      UserUpdated,
      expect.objectContaining({
        changes: {
          name: {
            after: 'Ana Rocha',
            before: 'Ana Ribeiro',
          },
        },
      }),
    )
  })

  it('writes every field sent, a contact only once no one else holds it, removed accounts included', async () => {
// turystack:if phone && !phone_proof
    const { updateProfile: update, userRepository } = updateProfile()
// turystack:else
    const { updateProfile: update } = updateProfile()
// turystack:end

    await update.execute({
      locale: 'pt-br',
      name: 'Ana Rocha',
// turystack:if phone && !phone_proof
      phone: '+5511987654321',
// turystack:end
      time_zone: 'America/Sao_Paulo',
      user_id: USER_ID,
    }, SYSTEM)

// turystack:if phone && !phone_proof
    const [query] = vi.mocked(userRepository.exists).mock.calls[0] ?? []

    expect(readQuery(query)).toMatchObject({
      where: {
        and: [
          {
            eq: [
              'phone',
              '+5511987654321',
            ],
          },
          {
            ne: [
              'user_id',
              USER_ID,
            ],
          },
        ],
      },
      withDeleted: true,
    })
// turystack:end
    expect(publisherService.publish).toHaveBeenCalledWith(
      UserUpdated,
      expect.objectContaining({
        changes: {
          locale: {
            after: 'pt-br',
            before: 'en',
          },
          name: {
            after: 'Ana Rocha',
            before: 'Ana Ribeiro',
          },
// turystack:if phone_required && !phone_proof
          phone: {
            after: '+5511987654321',
            before: '+5511998877665',
          },
// turystack:end
// turystack:if phone && !phone_required && !phone_proof
          phone: {
            after: '+5511987654321',
            before: null,
          },
// turystack:end
          time_zone: {
            after: 'America/Sao_Paulo',
            before: 'UTC',
          },
        },
        identifier: 'usr_00UTbTGAj02vptbQdLyYx7M8#2026-09-01T14:20:02.000Z',
      }),
    )
  })

// turystack:if phone && !phone_proof && !phone_required
  it('clears the phone without asking who holds it', async () => {
    const userRepository = fakeRepository<'iam_user'>({
      exists: false,
      findByIdOrThrow: trackEntity(
        mockUser({
          phone: '+5511987654321',
        }),
      ),
      update: vi.fn(async (user: User) => user),
    })

    await new UpdateUserUseCase(userRepository, publisherService).execute({
      phone: null,
      user_id: USER_ID,
    }, SYSTEM)

    expect(userRepository.exists).not.toHaveBeenCalled()
    expect(publisherService.publish).toHaveBeenCalledWith(
      UserUpdated,
      expect.objectContaining({
        changes: {
          phone: {
            after: null,
            before: '+5511987654321',
          },
        },
      }),
    )
  })

// turystack:end
  it('writes the photo and announces it', async () => {
    const { updateProfile: update } = updateProfile()
    const avatarUrl = `https://files.acme.test/users/${USER_ID}/user-avatar/${USER_ID}/ana.png`

    const user = await update.execute({
      avatar_url: avatarUrl,
      user_id: USER_ID,
    }, SYSTEM)

    expect(user.avatar_url).toBe(avatarUrl)
    expect(publisherService.publish).toHaveBeenCalledWith(
      UserUpdated,
      expect.objectContaining({
        changes: {
          avatar_url: {
            after: avatarUrl,
            before: null,
          },
        },
      }),
    )
  })

  it('writes and announces nothing when every field sent is the one it has', async () => {
    const { updateProfile: update, userRepository } = updateProfile()

    const user = await update.execute({
      locale: 'en',
      name: 'Ana Ribeiro',
// turystack:if phone && !phone_proof && !phone_required
      phone: null,
// turystack:end
      user_id: USER_ID,
    }, SYSTEM)

    expect(user.name).toBe('Ana Ribeiro')
    expect(userRepository.update).not.toHaveBeenCalled()
    expect(publisherService.publish).not.toHaveBeenCalled()
  })

// turystack:if phone && !phone_proof
  it('refuses a phone another account holds, and writes nothing', async () => {
    const { updateProfile: update, userRepository } = updateProfile(true)

    await expect(
      update.execute({
        phone: '+5511987654321',
        user_id: USER_ID,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.phoneTaken)
    expect(userRepository.update).not.toHaveBeenCalled()
  })
// turystack:end
// turystack:if email && !email_proof
  it('refuses an address another account holds, and writes nothing', async () => {
    const { updateProfile: update, userRepository } = updateProfile(true)

    await expect(
      update.execute({
        email: 'bia@acme.test',
        user_id: USER_ID,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.emailTaken)
    expect(userRepository.update).not.toHaveBeenCalled()
  })

  it('keeps an address of the person’s own normalized, and clears it without asking who holds it', async () => {
    const { updateProfile: update, userRepository } = updateProfile()

    const written = await update.execute({
      email: ' Ana.Nova@acme.test ',
      user_id: USER_ID,
    }, SYSTEM)

    expect(written.email).toBe('ana.nova@acme.test')
    expect(userRepository.exists).toHaveBeenCalledOnce()

    const cleared = await update.execute({
      email: null,
      user_id: USER_ID,
    }, SYSTEM)

    expect(cleared.email).toBeNull()
    expect(userRepository.exists).toHaveBeenCalledOnce()
  })
// turystack:end
})

describe('UpdateUserUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      UpdateUserUseCase,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    tables: iamTables,
  })

  let database: DatabaseCase
  let updateUser: UpdateUserUseCase

  async function person(email: string) {
    return database.repository('iam_user').insert({
      ...mockUserContacts(email),
      name: email.split('@')[0] ?? email,
    }, SYSTEM)
  }

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    updateUser = database.get(UpdateUserUseCase)
  })

  databaseTest('stores the profile fields given, leaving the rest', async () => {
    const ana = await person('ana@acme.test')

    await updateUser.execute({
      name: 'Ana Ribeiro',
// turystack:if phone && !phone_proof
      phone: '+5511999990000',
// turystack:end
      user_id: ana.user_id,
    }, SYSTEM)

    expect(await database.repository('iam_user').findById(ana.user_id, SYSTEM)).toMatchObject({
// turystack:if phone && !phone_proof && email_required
      email: 'ana@acme.test',
// turystack:end
// turystack:if !phone || phone_proof
      ...mockUserContacts('ana@acme.test'),
// turystack:end
      name: 'Ana Ribeiro',
// turystack:if phone && !phone_proof
      phone: '+5511999990000',
// turystack:end
    })
  })

// turystack:if phone && !phone_proof
  databaseTest('refuses a phone a removed account still holds', async () => {
    const ana = await person('ana@acme.test')
    const gone = await person('bia@acme.test')

    await database.repository('iam_user').updateById(gone.user_id, {
      phone: '+5511999990000',
    }, SYSTEM)
    await database.repository('iam_user').softDeleteById(gone.user_id, SYSTEM)

    await expect(
      updateUser.execute({
        phone: '+5511999990000',
        user_id: ana.user_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.phoneTaken)
  })
// turystack:end
// turystack:if email && !email_proof
  databaseTest('refuses an address a removed account still holds', async () => {
    const ana = await person('ana@acme.test')
    const gone = await person('bia@acme.test')

    await database.repository('iam_user').updateById(gone.user_id, {
      email: 'held@acme.test',
    }, SYSTEM)
    await database.repository('iam_user').softDeleteById(gone.user_id, SYSTEM)

    await expect(
      updateUser.execute({
        email: 'held@acme.test',
        user_id: ana.user_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.emailTaken)
  })
// turystack:end
})
