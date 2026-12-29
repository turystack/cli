import { ContextModule, systemReader } from '@turystack/nestjs-context'
import { fakeRepository } from '@turystack/nestjs-database/testing'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { describe, expect, it } from 'vitest'

import { iamTables } from '@/database.tables.js'
import { mockUser, type User } from '@/entities/user/index.js'
import { iamExceptions } from '@/support/iam.exceptions.js'
import { VerifyUserProofUseCase } from '@/use-cases/user/verify-user-proof/index.js'
import { mockUserContacts } from '@/entities/user/index.js'

const SYSTEM = {
  reader: systemReader(),
}

// turystack:if sign_in_password
const PROVED_AT = new Date('2026-09-02T10:00:00.123Z')
// turystack:end

function verifyProof(user: User | undefined) {
  return new VerifyUserProofUseCase(
    fakeRepository<'iam_user'>({
      findByIdOrThrow: async (_id: unknown, refusal: () => Error) => {
        if (!user) {
          throw refusal()
        }

        return user
      },
    }),
  )
}

describe('VerifyUserProofUseCase', () => {
// turystack:if sign_in_password
  it('lets a proof stand while the password is the one it was made with, or there is still none', async () => {
    const ana = mockUser({
      password_changed_at: PROVED_AT,
    })
    const passwordless = mockUser({
      password_changed_at: null,
    })

    await expect(verifyProof(ana).execute(ana, SYSTEM)).resolves.toBeUndefined()
    await expect(verifyProof(passwordless).execute(passwordless, SYSTEM)).resolves.toBeUndefined()
  })
// turystack:else
  it('lets a proof stand while the account does', async () => {
    const ana = mockUser()

    await expect(verifyProof(ana).execute(ana, SYSTEM)).resolves.toBeUndefined()
  })
// turystack:end

  it.each([
// turystack:if sign_in_password
    [
      'the password changed since',
      mockUser({
        password_changed_at: new Date('2026-09-02T10:00:00.124Z'),
      }),
    ],
// turystack:end
    [
      'the account was removed',
      undefined,
    ],
  ])('refuses it once %s', async (_case, user) => {
    await expect(
      verifyProof(user).execute({
// turystack:if sign_in_password
        password_changed_at: PROVED_AT,
// turystack:end
        user_id: mockUser().user_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.invalidCredentials)
  })
})

describe('VerifyUserProofUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      VerifyUserProofUseCase,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    tables: iamTables,
  })

  let database: DatabaseCase

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
  })

// turystack:if sign_in_password
  databaseTest('reads the instant back as it left through the sign-in, and refuses an older one', async () => {
    const userRepository = database.repository('iam_user')
    const ana = await userRepository.insert({
      ...mockUserContacts('ana@acme.test'),
      name: 'Ana Ribeiro',
      password_changed_at: PROVED_AT,
    }, SYSTEM)
    const verify = (passwordChangedAt: Date | null) =>
      database.get(VerifyUserProofUseCase).execute({
        password_changed_at: passwordChangedAt,
        user_id: ana.user_id,
      }, SYSTEM)

    await expect(
      verify(new Date(ana.password_changed_at?.toISOString() ?? 0)),
    ).resolves.toBeUndefined()
    await expect(verify(null)).rejects.toThrow(iamExceptions.invalidCredentials)
    await userRepository.softDeleteById(ana.user_id, SYSTEM)
    await expect(verify(PROVED_AT)).rejects.toThrow(iamExceptions.invalidCredentials)
  })
// turystack:else
  databaseTest('refuses it once the account is removed', async () => {
    const userRepository = database.repository('iam_user')
    const ana = await userRepository.insert({
      ...mockUserContacts('ana@acme.test'),
      name: 'Ana Ribeiro',
    }, SYSTEM)
    const verify = () =>
      database.get(VerifyUserProofUseCase).execute({
        user_id: ana.user_id,
      }, SYSTEM)

    await expect(verify()).resolves.toBeUndefined()
    await userRepository.softDeleteById(ana.user_id, SYSTEM)
    await expect(verify()).rejects.toThrow(iamExceptions.invalidCredentials)
  })
// turystack:end
})
