import { systemReader } from '@turystack/nestjs-context'
import { describe, expect, it } from 'vitest'

import { ContextModule } from '@turystack/nestjs-context'
import { fakeRepository } from '@turystack/nestjs-database/testing'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { withDatabase } from '@turystack/nestjs-testing/database'

import { databaseRelations, databaseSchema } from '__SCOPE__/database'

import { iamTables } from '@/database.tables.js'
import { ListUserContactsByIdsUseCase } from '@/use-cases/user/list-user-contacts-by-ids/index.js'
import { mockUserContacts } from '@/entities/user/index.js'

const SYSTEM = {
  reader: systemReader(),
}


const ANA = {
// turystack:if email
  email: 'ana@acme.test',
// turystack:end
  locale: 'pt-br',
// turystack:if phone
  phone: '+5511987654321',
// turystack:end
  user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
} as const

describe('ListUserContactsByIdsUseCase', () => {
  it('reads each person asked for once, in one read', async () => {
    const userRepository = fakeRepository<'iam_user'>({
      findMany: [
        ANA,
      ],
    })

    await expect(
      new ListUserContactsByIdsUseCase(userRepository).execute({
        user_ids: [
          ANA.user_id,
          ANA.user_id,
        ],
      }, SYSTEM),
    ).resolves.toEqual([
      ANA,
    ])
    expect(userRepository.findMany).toHaveBeenCalledOnce()
  })

  it('reads nothing when nobody is asked for', async () => {
    const userRepository = fakeRepository<'iam_user'>({
      findMany: [],
    })

    await expect(
      new ListUserContactsByIdsUseCase(userRepository).execute({
        user_ids: [],
      }, SYSTEM),
    ).resolves.toEqual([])
    expect(userRepository.findMany).not.toHaveBeenCalled()
  })
})

describe('ListUserContactsByIdsUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      ListUserContactsByIdsUseCase,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    tables: iamTables,
  })

  databaseTest('answers the contacts and the language of each account, and nothing of a deleted one', async ({ database }) => {
    const userRepository = database.repository('iam_user')
    const ana = await userRepository.insert({
// turystack:if email
      email: ANA.email,
// turystack:end
      locale: 'pt-br',
      name: 'Ana Ribeiro',
// turystack:if phone
      phone: ANA.phone,
// turystack:end
    }, SYSTEM)
    const gone = await userRepository.insert({
      ...mockUserContacts('bia@acme.test'),
      name: 'Bia Souza',
    }, SYSTEM)

    await userRepository.softDeleteById(gone.user_id, SYSTEM)

    await expect(
      database.get(ListUserContactsByIdsUseCase).execute({
        user_ids: [
          ana.user_id,
          gone.user_id,
        ],
      }, SYSTEM),
    ).resolves.toEqual([
      {
        ...ANA,
        user_id: ana.user_id,
      },
    ])
  })
})
