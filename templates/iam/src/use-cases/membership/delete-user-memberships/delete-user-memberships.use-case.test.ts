// turystack:file-if company
import type { PrefixedId } from '@turystack/fields'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { assert, describe, expect } from 'vitest'

import { ContextModule, systemReader } from '@turystack/nestjs-context'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'

import { iamExceptions } from '@/support/iam.exceptions.js'
import { SeedIam } from '@/support/iam.seed.js'

import { iamTables } from '@/database.tables.js'
import { mockUserContacts } from '@/entities/user/index.js'
import { DeleteUserMembershipsUseCase } from '@/use-cases/membership/delete-user-memberships/index.js'

const databaseTest = withDatabase({
  imports: [
    PublisherTestingModule.register({
      project: 'iam',
    }),
    ContextModule.register(),
  ],
  providers: [
    DeleteUserMembershipsUseCase,
    SeedIam,
  ],
  relationsResolver: databaseRelations,
  schemaResolver: databaseSchema,
  seed: (database) => database.get(SeedIam).execute(),
  tables: iamTables,
})

const SYSTEM = {
  reader: systemReader(),
}

function personIn(database: DatabaseCase, email: string) {
  return database.repository('iam_user').insert({
    ...mockUserContacts(email),
    name: email,
  }, SYSTEM)
}

function organizationIn(
  database: DatabaseCase,
  slug: string,
  kind: 'customer' | 'platform' = 'customer',
) {
  return database.repository('iam_organization').insert({
    kind,
    name: slug,
    slug,
    status: 'active',
// turystack:if workspaces
    workspace_mode: 'single',
// turystack:end
  }, SYSTEM)
}

async function memberIn(
  database: DatabaseCase,
  userId: PrefixedId<'usr'>,
  organizationId: PrefixedId<'org'>,
  key: string,
) {
  const role = await database.repository('iam_role').findFirst({
    ...SYSTEM,
    where: (fields, { and, eq, isNull }) =>
      and(eq(fields.key, key), isNull(fields.organization_id)),
  })

  assert(role, `no shipped role ${key}`)

  return database.repository('iam_membership').insert({
    organization_id: organizationId,
    role_id: role.role_id,
    status: 'active',
    user_id: userId,
// turystack:if workspaces
    workspace_id: null,
// turystack:end
  }, SYSTEM)
}

describe('DeleteUserMembershipsUseCase, on the database', () => {
  databaseTest('takes the person out of every organization, and nobody else out of any', async ({ database }) => {
    const ana = await personIn(database, 'ana@acme.test')
    const bia = await personIn(database, 'bia@acme.test')
    const acme = await organizationIn(database, 'acme')
    const globex = await organizationIn(database, 'globex')

    await memberIn(database, ana.user_id, acme.organization_id, 'owner')
    await memberIn(database, ana.user_id, globex.organization_id, 'member')

    const stays = await memberIn(database, bia.user_id, acme.organization_id, 'owner')
    const membershipsDeleted = await database
      .get(DeleteUserMembershipsUseCase)
      .execute({
        user_id: ana.user_id,
      }, SYSTEM)
    const live = await database.repository('iam_membership').findMany(SYSTEM)

    expect(membershipsDeleted).toHaveLength(2)
    expect(live.map((membership) => membership.membership_id)).toEqual([
      stays.membership_id,
    ])
  })

  databaseTest('refuses to leave an organization with no owner, and the person stays in all of them', async ({ database }) => {
    const ana = await personIn(database, 'ana@acme.test')
    const acme = await organizationIn(database, 'acme')
    const globex = await organizationIn(database, 'globex')

    await memberIn(database, ana.user_id, acme.organization_id, 'member')
    await memberIn(database, ana.user_id, globex.organization_id, 'owner')

    await expect(
      database.get(DeleteUserMembershipsUseCase).execute({
        user_id: ana.user_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.lastOwner)
    await expect(
      database.repository('iam_membership').findMany(SYSTEM),
    ).resolves.toHaveLength(2)
  })

  databaseTest('lets only one of two owners leaving at once go through', {
    meta: {
      committed: true,
    },
  }, async ({ database }) => {
    const ana = await personIn(database, 'ana@acme.test')
    const bia = await personIn(database, 'bia@acme.test')
    const acme = await organizationIn(database, 'acme')
    const leave = database.get(DeleteUserMembershipsUseCase)

    await memberIn(database, ana.user_id, acme.organization_id, 'owner')
    await memberIn(database, bia.user_id, acme.organization_id, 'owner')

    const outcomes = await Promise.allSettled(
      [
        ana,
        bia,
      ].map((person) =>
        leave.execute({
          user_id: person.user_id,
        }, SYSTEM),
      ),
    )

    expect(outcomes.map((outcome) => outcome.status).toSorted()).toEqual([
      'fulfilled',
      'rejected',
    ])
    await expect(
      database.repository('iam_membership').findMany(SYSTEM),
    ).resolves.toHaveLength(1)
  })
})
