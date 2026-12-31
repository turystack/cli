// turystack:file-if sign_in_code || invitation_code || sign_in_social || company && sign_up_email_code || company && sign_up_form && sign_up_phone_code
import { systemReader } from '@turystack/nestjs-context'
import { describe, expect, it, vi } from 'vitest'
import { ContextModule } from '@turystack/nestjs-context'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { iamTables } from '@/database.tables.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'

import { fixedClock } from '@turystack/nestjs-context/testing'
import { fakeRepository } from '@turystack/nestjs-database/testing'

import { iamExceptions } from '@/support/iam.exceptions.js'

import {
  mockUser,
  UserLastSignInChanged,
} from '@/entities/user/index.js'
import { ChangeUserLastSignInUseCase } from '@/use-cases/user/change-user-last-sign-in/index.js'
import type { PublisherService } from '@turystack/nestjs-events/publisher'
import { mockUserContacts } from '@/entities/user/index.js'

const SYSTEM = {
  reader: systemReader(),
}


const publisherService = {
  publish: vi.fn(),
} as unknown as PublisherService

const NOW = new Date('2026-09-07T09:41:00.000Z')

function recordSignIn(user = mockUser()) {
  const userRepository = fakeRepository<'iam_user'>({
    findByIdOrThrow: user,
    updateById: user,
  })

  return {
    recordSignIn: new ChangeUserLastSignInUseCase(userRepository, fixedClock(NOW), publisherService),
    user,
    userRepository,
  }
}

describe('ChangeUserLastSignInUseCase', () => {
  it('stamps the sign-in, and touches nothing else', async () => {
    const { recordSignIn: record, user, userRepository } = recordSignIn()

    await record.execute({
      user_id: user.user_id,
    }, SYSTEM)

    expect(userRepository.updateById).toHaveBeenCalledWith(user.user_id, {
      last_signed_in_at: NOW,
    }, SYSTEM)
    expect(publisherService.publish).toHaveBeenCalledWith(
      UserLastSignInChanged,
      expect.objectContaining({
        identifier: 'usr_00UTbTGAj02vptbQdLyYx7M8#2026-09-01T14:20:02.000Z',
      }),
    )
  })

  it('refuses an id with no account, and stamps nothing', async () => {
    const userRepository = fakeRepository<'iam_user'>({
      findByIdOrThrow: vi.fn(async (_id: unknown, notFound: () => Error) => {
        throw notFound()
      }),
      updateById: undefined,
    })

    await expect(
      new ChangeUserLastSignInUseCase(userRepository, fixedClock(NOW), publisherService).execute({
        user_id: 'usr_00UTbTGAj02vptbQdLyYx7QF',
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.userNotFound)
    expect(userRepository.updateById).not.toHaveBeenCalled()
  })
})

describe('ChangeUserLastSignInUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      ChangeUserLastSignInUseCase,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    tables: iamTables,
  })

  let database: DatabaseCase
  let changeUserLastSignIn: ChangeUserLastSignInUseCase

  async function person(email: string) {
    return database.repository('iam_user').insert({
      ...mockUserContacts(email),
      name: email.split('@')[0] ?? email,
    }, SYSTEM)
  }

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    changeUserLastSignIn = database.get(ChangeUserLastSignInUseCase)
  })

// turystack:if email_required
  databaseTest('stamps the sign-in, and never verifies the address', async () => {
    const ana = await person('ana@acme.test')

    await changeUserLastSignIn.execute({
      user_id: ana.user_id,
    }, SYSTEM)

    expect(await database.repository('iam_user').findById(ana.user_id, SYSTEM)).toMatchObject({
      email_verified_at: null,
      last_signed_in_at: expect.any(Date),
    })
  })

// turystack:end
  databaseTest('answers not found for a removed account', async () => {
    const ana = await person('ana@acme.test')

    await database.repository('iam_user').softDeleteById(ana.user_id, SYSTEM)

    await expect(
      changeUserLastSignIn.execute({
        user_id: ana.user_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.userNotFound)
  })
})
