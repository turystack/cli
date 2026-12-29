import { systemReader } from '@turystack/nestjs-context'
import { describe, expect, it, vi } from 'vitest'
import { ContextModule } from '@turystack/nestjs-context'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { iamTables } from '@/database.tables.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'

import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'

import { mockUser, mockUserContacts, mockUserIdentifier } from '@/entities/user/index.js'
import { FindUserUseCase } from '@/use-cases/user/find-user/index.js'

const SYSTEM = {
  reader: systemReader(),
}


describe('FindUserUseCase', () => {
// turystack:if !phone_proof || email_proof
  it('looks a person up by the address, trimmed and lower-cased', async () => {
    const ana = mockUser()
    const userRepository = fakeRepository<'iam_user'>({
      findFirst: ana,
    })

    const found = await new FindUserUseCase(userRepository).execute({
// turystack:if phone_proof
      identifier: '  ANA@acme.test ',
// turystack:else
      email: '  ANA@acme.test ',
// turystack:end
    }, SYSTEM)
    const [query] = vi.mocked(userRepository.findFirst).mock.calls[0] ?? []

    expect(found).toBe(ana)
// turystack:if email_verification && sign_up_phone_code
    expect(readQuery(query).where).toEqual({
      and: [
        {
          eq: [
            'email',
            'ana@acme.test',
          ],
        },
// turystack:if contact_claim_by_either
        {
          or: [
            {
              isNotNull: 'email_verified_at',
            },
            {
              isNull: 'phone_verified_at',
            },
          ],
        },
// turystack:else
        {
          isNotNull: 'email_verified_at',
        },
// turystack:end
      ],
    })
// turystack:else
    expect(readQuery(query).where).toEqual({
      eq: [
        'email',
        'ana@acme.test',
      ],
    })
// turystack:end
  })

// turystack:end
// turystack:if phone_proof
  it('looks a person up by the number', async () => {
    const ana = mockUser()
    const userRepository = fakeRepository<'iam_user'>({
      findFirst: ana,
    })

    const found = await new FindUserUseCase(userRepository).execute({
      identifier: ' +5511998877665 ',
    }, SYSTEM)
    const [query] = vi.mocked(userRepository.findFirst).mock.calls[0] ?? []

    expect(found).toBe(ana)
    expect(readQuery(query).where).toEqual({
      eq: [
        'phone',
        '+5511998877665',
      ],
    })
  })

// turystack:end
  it('looks a person up by id', async () => {
    const ana = mockUser()
    const userRepository = fakeRepository<'iam_user'>({
      findById: ana,
    })

    const found = await new FindUserUseCase(userRepository).execute({
      user_id: ana.user_id,
    }, SYSTEM)

    expect(found).toBe(ana)
    expect(userRepository.findById).toHaveBeenCalledWith(ana.user_id, SYSTEM)
  })

  it('answers nothing for a contact with no account', async () => {
    const userRepository = fakeRepository<'iam_user'>({
      findFirst: undefined,
    })

    await expect(
      new FindUserUseCase(userRepository).execute({
        ...mockUserIdentifier('nobody@acme.test'),
      }, SYSTEM),
    ).resolves.toBeUndefined()
  })
})

describe('FindUserUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      FindUserUseCase,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    tables: iamTables,
  })

  let database: DatabaseCase
  let findUser: FindUserUseCase

  async function person(email: string) {
    return database.repository('iam_user').insert({
      ...mockUserContacts(email),
      name: email.split('@')[0] ?? email,
    }, SYSTEM)
  }

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    findUser = database.get(FindUserUseCase)
  })

  databaseTest('finds a person by the contact, and nobody once removed', async () => {
    const ana = await person('ana@acme.test')

    expect(
      await findUser.execute({
        ...mockUserIdentifier('ana@acme.test'),
      }, SYSTEM),
    ).toMatchObject({
      user_id: ana.user_id,
    })

    await database.repository('iam_user').softDeleteById(ana.user_id, SYSTEM)

    expect(
      await findUser.execute({
        ...mockUserIdentifier('ana@acme.test'),
      }, SYSTEM),
    ).toBeUndefined()
    expect(
      await findUser.execute({
        user_id: ana.user_id,
      }, SYSTEM),
    ).toBeUndefined()
  })
})
