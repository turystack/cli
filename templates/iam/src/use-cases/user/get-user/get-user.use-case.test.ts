import { systemReader } from '@turystack/nestjs-context'
import { describe, expect, it, vi } from 'vitest'
import { ContextModule } from '@turystack/nestjs-context'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { iamTables } from '@/database.tables.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'

import { fakeRepository } from '@turystack/nestjs-database/testing'

import { iamExceptions } from '@/support/iam.exceptions.js'

import { mockUser } from '@/entities/user/index.js'
import { GetUserUseCase } from '@/use-cases/user/get-user/index.js'
import { mockUserContacts } from '@/entities/user/index.js'

const SYSTEM = {
  reader: systemReader(),
}


describe('GetUserUseCase', () => {
  it('reads the person by id', async () => {
    const ana = mockUser()
    const userRepository = fakeRepository<'iam_user'>({
      findByIdOrThrow: ana,
    })

    await expect(
      new GetUserUseCase(userRepository).execute({
        user_id: ana.user_id,
      }, SYSTEM),
    ).resolves.toBe(ana)
  })

  it('refuses an id with no account as a user not found', async () => {
    const userRepository = fakeRepository<'iam_user'>({
      findByIdOrThrow: vi.fn(
        async (_id: unknown, notFound: () => Error) => {
          throw notFound()
        },
      ),
    })

    await expect(
      new GetUserUseCase(userRepository).execute({
        user_id: 'usr_00UTbTGAj02vptbQdLyYx7QF',
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.userNotFound)
  })
})

describe('GetUserUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      GetUserUseCase,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    tables: iamTables,
  })

  let database: DatabaseCase
  let getUser: GetUserUseCase

  async function person(email: string) {
    return database.repository('iam_user').insert({
      ...mockUserContacts(email),
      name: email.split('@')[0] ?? email,
    }, SYSTEM)
  }

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    getUser = database.get(GetUserUseCase)
  })

  databaseTest('reads the stored person, and answers not found once removed', async () => {
    const ana = await person('ana@acme.test')

    expect(
      await getUser.execute({
        user_id: ana.user_id,
      }, SYSTEM),
    ).toMatchObject(mockUserContacts('ana@acme.test'))

    await database.repository('iam_user').softDeleteById(ana.user_id, SYSTEM)

    await expect(
      getUser.execute({
        user_id: ana.user_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.userNotFound)
  })
})
