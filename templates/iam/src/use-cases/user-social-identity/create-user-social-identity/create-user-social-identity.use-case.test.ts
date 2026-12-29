// turystack:file-if email_proof && sign_in_social
import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { describe, expect, it, vi } from 'vitest'

import { fakeRepository } from '@turystack/nestjs-database/testing'

import {
  mockUserSocialIdentity,
  UserSocialIdentityCreated,
} from '@/entities/user-social-identity/index.js'
import { CreateUserSocialIdentityUseCase } from '@/use-cases/user-social-identity/create-user-social-identity/index.js'
import { ContextModule } from '@turystack/nestjs-context'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { iamTables } from '@/database.tables.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import type { PublisherService } from '@turystack/nestjs-events/publisher'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { mockUserContacts } from '@/entities/user/index.js'

const SYSTEM = {
  reader: systemReader(),
}


const socialProfile = {
  email: 'Ana@Acme.test',
  id: '104729183746501928374',
  provider: '__SOCIAL_PROVIDER__',
} as const

const USER_ID: PrefixedId<'usr'> = 'usr_00UTbTGAj02vptbQdLyYx7M8'

describe('CreateUserSocialIdentityUseCase', () => {
  it('links the identity to the account and says so on the bus', async () => {
    const created = mockUserSocialIdentity()
    const publisherService = {
      publish: vi.fn(),
    } as unknown as PublisherService
    const userSocialIdentityRepository = fakeRepository<'iam_user_social_identity'>({
      insert: created,
    })

    await expect(
      new CreateUserSocialIdentityUseCase(
        userSocialIdentityRepository,
        publisherService,
      ).execute({
        profile: socialProfile,
        user_id: USER_ID,
      }, SYSTEM),
    ).resolves.toBe(created)
    expect(userSocialIdentityRepository.insert).toHaveBeenCalledWith({
      provider: '__SOCIAL_PROVIDER__',
      provider_email: 'Ana@Acme.test',
      provider_user_id: '104729183746501928374',
      user_id: USER_ID,
    }, SYSTEM)
    expect(publisherService.publish).toHaveBeenCalledWith(
      UserSocialIdentityCreated,
      expect.objectContaining({
        user_social_identity_id: 'usi_00UTbTGAT02vptbQdLyYx7M8',
        user_id: created.user_id,
      }),
    )
  })
})

describe('CreateUserSocialIdentityUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      CreateUserSocialIdentityUseCase,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    tables: iamTables,
  })

  let database: DatabaseCase
  let createUserSocialIdentity: CreateUserSocialIdentityUseCase

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    createUserSocialIdentity = database.get(CreateUserSocialIdentityUseCase)
  })

  databaseTest('stores the link of the identity to the account', async () => {
    const user = await database.repository('iam_user').insert({
      ...mockUserContacts('ana@acme.test'),
      locale: 'en',
      name: 'Ana Ribeiro',
      time_zone: 'UTC',
    }, SYSTEM)

    await createUserSocialIdentity.execute({
      profile: socialProfile,
      user_id: user.user_id,
    }, SYSTEM)

    await expect(
      database.repository('iam_user_social_identity').findMany(SYSTEM),
    ).resolves.toEqual([
      expect.objectContaining({
        provider: '__SOCIAL_PROVIDER__',
        provider_email: 'Ana@Acme.test',
        provider_user_id: '104729183746501928374',
        user_id: user.user_id,
      }),
    ])
  })
})
