// turystack:file-if company && sign_up_email_code || company && sign_up_form && sign_up_phone_code
import { describe, expect, it, vi } from 'vitest'

import { ContextModule, systemReader } from '@turystack/nestjs-context'
import { fakeRepository } from '@turystack/nestjs-database/testing'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'

import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { iamTables } from '@/database.tables.js'

import { mockUser, mockUserContacts, type User } from '@/entities/user/index.js'
import { VerifySignUpUserUseCase } from '@/use-cases/user/verify-sign-up-user/index.js'

const SYSTEM = {
  reader: systemReader(),
}
// turystack:if sign_in_password
const NOW = new Date('2026-09-07T09:41:00.000Z')
// turystack:end
const PROVED = new Date('2026-09-02T10:00:00.000Z')

const typed = mockUserContacts('ana@acme.test')

function ana() {
  return mockUser({
    ...typed,
// turystack:if sign_up_email_code
    email_verified_at: PROVED,
// turystack:end
// turystack:if sign_up_phone_code
    phone_verified_at: PROVED,
// turystack:end
  })
}

function verifySignUpUser(holders: User[]) {
  const userRepository = fakeRepository<'iam_user'>({
    findMany: holders,
  })

  return {
    verifySignUpUser: new VerifySignUpUserUseCase(
      userRepository,
// turystack:if sign_in_password
      {
        now: () => NOW,
      } as ConstructorParameters<typeof VerifySignUpUserUseCase>[1],
// turystack:end
    ),
    userRepository,
  }
}

describe('VerifySignUpUserUseCase', () => {
  it('answers the account of who proved its contact, in a single read', async () => {
    const user = ana()
    const { verifySignUpUser: useCase, userRepository } = verifySignUpUser([
      user,
    ])

    await expect(useCase.execute(typed, SYSTEM)).resolves.toBe(user)
    expect(vi.mocked(userRepository.findMany)).toHaveBeenCalledTimes(1)
  })

  it('answers nothing when nobody, or more than one person, holds the contacts', async () => {
    await expect(
      verifySignUpUser([]).verifySignUpUser.execute(typed, SYSTEM),
    ).resolves.toBeUndefined()
    await expect(
      verifySignUpUser([
        ana(),
        mockUser(),
      ]).verifySignUpUser.execute(typed, SYSTEM),
    ).resolves.toBeUndefined()
  })

  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      VerifySignUpUserUseCase,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    tables: iamTables,
  })

  let database: DatabaseCase

  databaseTest.beforeEach(({ database: caseDatabase }) => {
    database = caseDatabase
  })

  databaseTest('finds who holds the contacts, whatever the case typed, and nobody once removed', async () => {
    const holder = await database.repository('iam_user').insert({
      ...typed,
// turystack:if sign_up_email_code
      email_verified_at: PROVED,
// turystack:end
      name: 'Ana Ribeiro',
// turystack:if sign_up_phone_code
      phone_verified_at: PROVED,
// turystack:end
    }, SYSTEM)
    const useCase = database.get(VerifySignUpUserUseCase)

    await expect(
      useCase.execute({
        ...typed,
// turystack:if email_required
        email: ' ANA@acme.test ',
// turystack:end
      }, SYSTEM),
    ).resolves.toMatchObject({
      user_id: holder.user_id,
    })
    await expect(
      useCase.execute(mockUserContacts('bia@acme.test'), SYSTEM),
    ).resolves.toBeUndefined()

    await database.repository('iam_user').softDeleteById(holder.user_id, SYSTEM)

    await expect(useCase.execute(typed, SYSTEM)).resolves.toBeUndefined()
  })
})
