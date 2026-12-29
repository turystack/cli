import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { describe, expect, it, vi } from 'vitest'

import { ContextModule, systemReader } from '@turystack/nestjs-context'
import { fakeRepository } from '@turystack/nestjs-database/testing'
import type { PublisherService } from '@turystack/nestjs-events/publisher'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { withDatabase } from '@turystack/nestjs-testing/database'

import { iamExceptions } from '@/support/iam.exceptions.js'

import { iamTables } from '@/database.tables.js'
import { mockUser, mockUserContacts, UserDeleted } from '@/entities/user/index.js'
import { DeleteUserUseCase } from '@/use-cases/user/delete-user/index.js'

const SYSTEM = {
  reader: systemReader(),
}

describe('DeleteUserUseCase', () => {
  it('marks the account as deleted and says so on the bus', async () => {
    const ana = mockUser()
    const publisherService = {
      publish: vi.fn(),
    } as unknown as PublisherService
    const userRepository = fakeRepository<'iam_user'>({
      findByIdOrThrow: ana,
      softDeleteById: ana,
    })

    await expect(
      new DeleteUserUseCase(userRepository, publisherService).execute({
        user_id: ana.user_id,
      }, SYSTEM),
    ).resolves.toBe(ana)
    expect(publisherService.publish).toHaveBeenCalledExactlyOnceWith(
      UserDeleted,
      expect.objectContaining({
        identifier: 'usr_00UTbTGAj02vptbQdLyYx7M8#2026-09-01T14:20:02.000Z',
        user_id: ana.user_id,
      }),
    )
  })
})

describe('DeleteUserUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      DeleteUserUseCase,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    tables: iamTables,
  })

  databaseTest('keeps the row, out of every live read, and answers not found the second time', async ({ database }) => {
    const userRepository = database.repository('iam_user')
    const ana = await userRepository.insert({
      ...mockUserContacts('ana@acme.test'),
      name: 'Ana Ribeiro',
    }, SYSTEM)
    const input = {
      user_id: ana.user_id,
    }

    await database.get(DeleteUserUseCase).execute(input, SYSTEM)

    await expect(
      userRepository.findById(ana.user_id, SYSTEM),
    ).resolves.toBeUndefined()
    await expect(
      userRepository.findById(ana.user_id, {
        ...SYSTEM,
        withDeleted: true,
      }),
    ).resolves.toMatchObject({
      name: 'Ana Ribeiro',
    })
    await expect(
      database.get(DeleteUserUseCase).execute(input, SYSTEM),
    ).rejects.toThrow(iamExceptions.userNotFound)
  })
})
