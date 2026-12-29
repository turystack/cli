// turystack:file-if sign_in_social
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { describe, expect, it, vi } from 'vitest'

import { ContextModule, systemReader } from '@turystack/nestjs-context'
import { fakeRepository } from '@turystack/nestjs-database/testing'
import type { PublisherService } from '@turystack/nestjs-events/publisher'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'

import { iamExceptions } from '@/support/iam.exceptions.js'

import { iamTables } from '@/database.tables.js'
import { mockUserContacts } from '@/entities/user/index.js'
import {
  mockUserSocialIdentity,
  UserSocialIdentityDeleted,
} from '@/entities/user-social-identity/index.js'
import { DeleteUserSocialIdentityUseCase } from '@/use-cases/user-social-identity/delete-user-social-identity/index.js'

const SYSTEM = {
  reader: systemReader(),
}

describe('DeleteUserSocialIdentityUseCase', () => {
  it('removes the link for good, says so on the bus and answers the record', async () => {
    const identity = mockUserSocialIdentity()
    const publisherService = {
      publish: vi.fn(),
    } as unknown as PublisherService
    const userSocialIdentityRepository = fakeRepository<'iam_user_social_identity'>({
      deleteById: identity,
      findByIdOrThrow: identity,
    })

    await expect(
      new DeleteUserSocialIdentityUseCase(
        userSocialIdentityRepository,
        publisherService,
      ).execute({
        user_social_identity_id: identity.user_social_identity_id,
      }, SYSTEM),
    ).resolves.toBe(identity)
    expect(userSocialIdentityRepository.deleteById).toHaveBeenCalledExactlyOnceWith(
      identity.user_social_identity_id,
      SYSTEM,
    )
    expect(publisherService.publish).toHaveBeenCalledExactlyOnceWith(
      UserSocialIdentityDeleted,
      identity,
    )
  })
})

describe('DeleteUserSocialIdentityUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      DeleteUserSocialIdentityUseCase,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    tables: iamTables,
  })

  async function linkedPerson(database: DatabaseCase, address: string) {
    const user = await database.repository('iam_user').insert({
      ...mockUserContacts(address),
      name: address,
    }, SYSTEM)

    return database.repository('iam_user_social_identity').insert({
      provider: '__SOCIAL_PROVIDER__',
      provider_email: address,
      provider_user_id: `subject-of-${address}`,
      user_id: user.user_id,
    }, SYSTEM)
  }

  databaseTest('takes the person’s own link away, and answers another person’s as not found', async ({ database }) => {
    const ana = await linkedPerson(database, 'ana@acme.test')
    const bia = await linkedPerson(database, 'bia@acme.test')
    const deleteUserSocialIdentity = database.get(DeleteUserSocialIdentityUseCase)
    const asAna = {
      reader: {
        kind: 'person',
        user_id: ana.user_id,
      },
    } as const

    await expect(
      deleteUserSocialIdentity.execute({
        user_social_identity_id: bia.user_social_identity_id,
      }, asAna),
    ).rejects.toThrow(iamExceptions.socialIdentityNotFound)
    await expect(
      deleteUserSocialIdentity.execute({
        user_social_identity_id: ana.user_social_identity_id,
      }, asAna),
    ).resolves.toEqual(ana)
    await expect(
      database.repository('iam_user_social_identity').findMany(SYSTEM),
    ).resolves.toEqual([
      bia,
    ])
  })
})
