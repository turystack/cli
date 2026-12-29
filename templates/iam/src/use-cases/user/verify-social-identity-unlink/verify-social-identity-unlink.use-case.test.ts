// turystack:file-if sign_in_social
import type { PrefixedId } from '@turystack/fields'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { describe, expect, it, vi } from 'vitest'

import { ContextModule, systemReader } from '@turystack/nestjs-context'
import { fakeRepository } from '@turystack/nestjs-database/testing'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'

import { iamExceptions } from '@/support/iam.exceptions.js'

import { iamTables } from '@/database.tables.js'
import { mockUser, mockUserContacts } from '@/entities/user/index.js'
import { mockUserSocialIdentity } from '@/entities/user-social-identity/index.js'
import { VerifySocialIdentityUnlinkUseCase } from '@/use-cases/user/verify-social-identity-unlink/index.js'

const SYSTEM = {
  reader: systemReader(),
}

const OTHER_IDENTITY_ID: PrefixedId<'usi'> = 'usi_00UTbTGAT02vptbQdLyYx7M9'

function verifying(linked: { user_social_identity_id: PrefixedId<'usi'> }[]) {
  const userRepository = fakeRepository<'iam_user'>({
    findByIdOrThrow: Object.assign(mockUser(), {
      social_identities: linked,
    }),
  })

  return {
    userRepository,
    verifySocialIdentityUnlink: new VerifySocialIdentityUnlinkUseCase(
      userRepository,
    ),
  }
}

describe('VerifySocialIdentityUnlinkUseCase', () => {
  it('lets one of two providers go, the person held until the caller commits', async () => {
    const identity = mockUserSocialIdentity()
    const { userRepository, verifySocialIdentityUnlink } = verifying([
      identity,
      mockUserSocialIdentity({
        user_social_identity_id: OTHER_IDENTITY_ID,
      }),
    ])

    await expect(
      verifySocialIdentityUnlink.execute(identity, SYSTEM),
    ).resolves.toBeUndefined()
    expect(userRepository.findByIdOrThrow).toHaveBeenCalledWith(
      identity.user_id,
      expect.any(Function),
      expect.objectContaining({
        lock: 'update',
      }),
    )
  })

  it('refuses the only way into the account', async () => {
    const identity = mockUserSocialIdentity()
    const { verifySocialIdentityUnlink } = verifying([
      identity,
    ])

    await expect(
      verifySocialIdentityUnlink.execute(identity, SYSTEM),
    ).rejects.toThrow(iamExceptions.lastSignInMethod)
  })

  it('refuses as not found one that is not linked to the person, before any other reason', async () => {
    const identity = mockUserSocialIdentity()
    const { verifySocialIdentityUnlink } = verifying([
      identity,
    ])

    await expect(
      verifySocialIdentityUnlink.execute(
        {
          user_id: identity.user_id,
          user_social_identity_id: OTHER_IDENTITY_ID,
        },
        SYSTEM,
      ),
    ).rejects.toThrow(iamExceptions.socialIdentityNotFound)
  })

  it('refuses an id with no account', async () => {
    const userRepository = fakeRepository<'iam_user'>({
      findByIdOrThrow: vi.fn(async (_id: unknown, notFound: () => Error) => {
        throw notFound()
      }),
    })

    await expect(
      new VerifySocialIdentityUnlinkUseCase(userRepository).execute(
        mockUserSocialIdentity(),
        SYSTEM,
      ),
    ).rejects.toThrow(iamExceptions.userNotFound)
  })
})

describe('VerifySocialIdentityUnlinkUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      ContextModule.register(),
    ],
    providers: [
      VerifySocialIdentityUnlinkUseCase,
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

  databaseTest('counts the providers of the person alone, and refuses the last one', async ({ database }) => {
    const ana = await linkedPerson(database, 'ana@acme.test')
    const bia = await linkedPerson(database, 'bia@acme.test')
    const verifySocialIdentityUnlink = database.get(VerifySocialIdentityUnlinkUseCase)

    await expect(
      verifySocialIdentityUnlink.execute(ana, SYSTEM),
    ).rejects.toThrow(iamExceptions.lastSignInMethod)
    await expect(
      verifySocialIdentityUnlink.execute(
        {
          user_id: ana.user_id,
          user_social_identity_id: bia.user_social_identity_id,
        },
        SYSTEM,
      ),
    ).rejects.toThrow(iamExceptions.socialIdentityNotFound)
  })
})
