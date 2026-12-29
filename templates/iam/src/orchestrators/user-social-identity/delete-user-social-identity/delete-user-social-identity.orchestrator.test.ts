// turystack:file-if sign_in_social
import type { PrefixedId } from '@turystack/fields'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { describe, expect } from 'vitest'

import { ContextModule, systemReader } from '@turystack/nestjs-context'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'

import { iamExceptions } from '@/support/iam.exceptions.js'

import { iamTables } from '@/database.tables.js'
import { mockUserContacts } from '@/entities/user/index.js'
import { DeleteUserSocialIdentityOrchestrator } from '@/orchestrators/user-social-identity/delete-user-social-identity/index.js'
import { VerifySocialIdentityUnlinkUseCase } from '@/use-cases/user/verify-social-identity-unlink/index.js'
import { DeleteUserSocialIdentityUseCase } from '@/use-cases/user-social-identity/delete-user-social-identity/index.js'

const databaseTest = withDatabase({
  imports: [
    PublisherTestingModule.register({
      project: 'iam',
    }),
    ContextModule.register(),
  ],
  providers: [
    DeleteUserSocialIdentityOrchestrator,
    DeleteUserSocialIdentityUseCase,
    VerifySocialIdentityUnlinkUseCase,
  ],
  relationsResolver: databaseRelations,
  schemaResolver: databaseSchema,
  tables: iamTables,
})

const SYSTEM = {
  reader: systemReader(),
}

function link(database: DatabaseCase, userId: PrefixedId<'usr'>, subject: string) {
  return database.repository('iam_user_social_identity').insert({
    provider: '__SOCIAL_PROVIDER__',
    provider_email: null,
    provider_user_id: subject,
    user_id: userId,
  }, SYSTEM)
}

describe('DeleteUserSocialIdentityOrchestrator, on the database', () => {
  databaseTest('unlinks one provider and refuses the last one, which stays linked', async ({ database }) => {
    const ana = await database.repository('iam_user').insert({
      ...mockUserContacts('ana@acme.test'),
      name: 'Ana Ribeiro',
    }, SYSTEM)
    const first = await link(database, ana.user_id, 'first')
    const last = await link(database, ana.user_id, 'last')
    const unlink = (userSocialIdentityId: PrefixedId<'usi'>) =>
      database.get(DeleteUserSocialIdentityOrchestrator).execute(
        {
          user_id: ana.user_id,
          user_social_identity_id: userSocialIdentityId,
        },
        {
          reader: {
            kind: 'person',
            user_id: ana.user_id,
          },
        },
      )

    await expect(unlink(first.user_social_identity_id)).resolves.toEqual(first)
    await expect(unlink(last.user_social_identity_id)).rejects.toThrow(
      iamExceptions.lastSignInMethod,
    )
    await expect(
      database.repository('iam_user_social_identity').findMany(SYSTEM),
    ).resolves.toEqual([
      last,
    ])
  })
})
