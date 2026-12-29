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
import { DeleteUserOrchestrator } from '@/orchestrators/user/delete-user/index.js'
// turystack:if company
import { DeleteUserMembershipsUseCase } from '@/use-cases/membership/delete-user-memberships/index.js'
// turystack:end
import { RevokeSessionsUseCase } from '@/use-cases/session/revoke-sessions/index.js'
import { DeleteUserUseCase } from '@/use-cases/user/delete-user/index.js'
// turystack:if !company
import { DeleteUserRolesUseCase } from '@/use-cases/user-role/delete-user-roles/index.js'
// turystack:end

const databaseTest = withDatabase({
  imports: [
    PublisherTestingModule.register({
      project: 'iam',
    }),
    ContextModule.register(),
  ],
  providers: [
    DeleteUserOrchestrator,
    DeleteUserUseCase,
// turystack:if company
    DeleteUserMembershipsUseCase,
// turystack:else
    DeleteUserRolesUseCase,
// turystack:end
    RevokeSessionsUseCase,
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
    name: 'Ana Ribeiro',
  }, SYSTEM)
}

// turystack:if company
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
// turystack:end

// turystack:if !company
async function holding(
  database: DatabaseCase,
  userId: PrefixedId<'usr'>,
  key: 'customer' | 'operator',
) {
  const role = await database.repository('iam_role').findFirst({
    ...SYSTEM,
    where: (fields, { eq }) => eq(fields.key, key),
  })

  assert(role, `no shipped role ${key}`)

  return database.repository('iam_user_role').insert({
    audience: role.audience,
    role_id: role.role_id,
    user_id: userId,
  }, SYSTEM)
}
// turystack:end

function sessionIn(
  database: DatabaseCase,
  userId: PrefixedId<'usr'>,
  overrides: {
    device?: string
    expires_at?: Date
    last_used_at?: Date
  } = {},
) {
  return database.repository('iam_session').insert({
    client: 'backoffice',
    device: overrides.device ?? 'Chrome',
    expires_at: overrides.expires_at ?? new Date('2100-01-01T00:00:00.000Z'),
    last_used_at: overrides.last_used_at ?? new Date('2026-09-01T00:00:00.000Z'),
    method: '__SESSION_METHOD__',
    refresh_token_hash: `hash-${Math.random()}`,
    status: 'active',
    user_id: userId,
  }, SYSTEM)
}

function remove(database: DatabaseCase, userId: PrefixedId<'usr'>) {
  return database.get(DeleteUserOrchestrator).execute(
    {
      user_id: userId,
    },
    {
      reader: {
        kind: 'person',
        user_id: userId,
      },
    },
  )
}

describe('DeleteUserOrchestrator, on the database', () => {
  databaseTest('deletes the account, takes it out of where it was and ends every session of it', async ({ database }) => {
    const ana = await personIn(database, 'ana@acme.test')
    const bia = await personIn(database, 'bia@acme.test')
// turystack:if company
    const acme = await organizationIn(database, 'acme')

    await memberIn(database, ana.user_id, acme.organization_id, 'owner')
    await memberIn(database, bia.user_id, acme.organization_id, 'owner')
// turystack:else
    await holding(database, ana.user_id, 'operator')
    await holding(database, bia.user_id, 'operator')
// turystack:end

    const session = await sessionIn(database, ana.user_id)
    const other = await sessionIn(database, bia.user_id)

    await expect(remove(database, ana.user_id)).resolves.toMatchObject({
      user_id: ana.user_id,
    })
    await expect(
      database.repository('iam_user').findById(ana.user_id, SYSTEM),
    ).resolves.toBeUndefined()
    await expect(
// turystack:if company
      database.repository('iam_membership').findMany(SYSTEM),
// turystack:else
      database.repository('iam_user_role').findMany(SYSTEM),
// turystack:end
    ).resolves.toMatchObject([
      {
        user_id: bia.user_id,
      },
    ])
    await expect(
      database.repository('iam_session').findById(session.session_id, SYSTEM),
    ).resolves.toMatchObject({
      revoke_reason: 'account_deleted',
      status: 'revoked',
    })
    await expect(
      database.repository('iam_session').findById(other.session_id, SYSTEM),
    ).resolves.toMatchObject({
      status: 'active',
    })
  })

// turystack:if company
  databaseTest('refuses the last owner, and the account and its session stay', async ({ database }) => {
// turystack:else
  databaseTest('refuses the last operator, and the account and its session stay', async ({ database }) => {
// turystack:end
    const ana = await personIn(database, 'ana@acme.test')
// turystack:if company
    const acme = await organizationIn(database, 'acme')

    await memberIn(database, ana.user_id, acme.organization_id, 'owner')
// turystack:else
    await holding(database, ana.user_id, 'operator')
// turystack:end

    const session = await sessionIn(database, ana.user_id)

    await expect(remove(database, ana.user_id)).rejects.toThrow(
// turystack:if company
      iamExceptions.lastOwner,
// turystack:else
      iamExceptions.lastOperator,
// turystack:end
    )
    await expect(
      database.repository('iam_user').findById(ana.user_id, SYSTEM),
    ).resolves.toMatchObject({
      user_id: ana.user_id,
    })
    await expect(
      database.repository('iam_session').findById(session.session_id, SYSTEM),
    ).resolves.toMatchObject({
      status: 'active',
    })
  })
})
