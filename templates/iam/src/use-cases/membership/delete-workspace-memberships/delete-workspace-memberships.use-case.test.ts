// turystack:file-if workspaces
import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { describe, expect, it, vi } from 'vitest'
import { ContextModule } from '@turystack/nestjs-context'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { iamTables } from '@/database.tables.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { SeedIam } from '@/support/iam.seed.js'

import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'

import { DeleteWorkspaceMembershipsUseCase } from '@/use-cases/membership/delete-workspace-memberships/index.js'
import {
  MembershipDeleted,
  mockMembership,
} from '@/entities/membership/index.js'
import type { PublisherService } from '@turystack/nestjs-events/publisher'
import { mockUserContacts } from '@/entities/user/index.js'

const SYSTEM = {
  reader: systemReader(),
}


const publisherService = {
  publish: vi.fn(),
} as unknown as PublisherService

describe('DeleteWorkspaceMembershipsUseCase', () => {
  it('soft deletes every membership scoped to the workspace', async () => {
    const membershipRepository = fakeRepository<'iam_membership'>({
      softDeleteMany: [
        mockMembership(),
      ],
    })
    const removeWorkspaceMemberships = new DeleteWorkspaceMembershipsUseCase(
      membershipRepository,
      publisherService,
    )

    await removeWorkspaceMemberships.execute({
      workspace_id: 'wks_00UTbSSHa02u9JdR1lZSjsKO',
    }, SYSTEM)

    expect(
      readQuery(
        vi.mocked(membershipRepository.softDeleteMany).mock.calls[0]?.[0],
      ).where,
    ).toEqual({
      eq: [
        'workspace_id',
        'wks_00UTbSSHa02u9JdR1lZSjsKO',
      ],
    })
    expect(publisherService.publish).toHaveBeenCalledWith(
      MembershipDeleted,
      expect.objectContaining({
        identifier: 'mbr_00UTbSdqC02wF1qAH06PRpRo#2026-09-01T14:25:40.000Z',
      }),
    )
  })
})

describe('DeleteWorkspaceMembershipsUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      DeleteWorkspaceMembershipsUseCase,
      SeedIam,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let deleteWorkspaceMemberships: DeleteWorkspaceMembershipsUseCase

  async function organization(slug: string) {
    return database.repository('iam_organization').insert({
      kind: 'customer',
      name: `Acme ${slug}`,
      slug,
    }, SYSTEM)
  }

  async function workspaceOf(organizationId: PrefixedId<'org'>, slug: string) {
    return database.repository('iam_workspace').insert({
      is_default: false,
      name: slug,
      organization_id: organizationId,
      slug,
    }, SYSTEM)
  }

  async function person(email: string) {
    return database.repository('iam_user').insert({
      ...mockUserContacts(email),
      name: email.split('@')[0] ?? email,
    }, SYSTEM)
  }

  async function shippedRole(key: string) {
    const role = await database.repository('iam_role').findFirstOrThrow(
      { ...SYSTEM,
        where: (fields, { and, eq, isNull }) =>
          and(eq(fields.key, key), isNull(fields.organization_id)),
      },
      () => new Error(`no shipped role ${key}`),
    )

    return role.role_id
  }

  async function member(
    organizationId: PrefixedId<'org'>,
    email: string,
    workspaceId: PrefixedId<'wks'> | null = null,
  ) {
    const user = await person(email)

    return database.repository('iam_membership').insert({
      organization_id: organizationId,
      role_id: await shippedRole('member'),
      status: 'active',
      user_id: user.user_id,
      workspace_id: workspaceId,
    }, SYSTEM)
  }

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    deleteWorkspaceMemberships = database.get(DeleteWorkspaceMembershipsUseCase)
  })

  databaseTest('soft deletes the workspace’s memberships, keeping the organization-wide and other workspaces’ ones', async () => {
    const acme = await organization('acme')
    const sales = await workspaceOf(acme.organization_id, 'sales')
    const support = await workspaceOf(acme.organization_id, 'support')

    await member(acme.organization_id, 'ana@acme.test', sales.workspace_id)
    const organizationWide = await member(acme.organization_id, 'bia@acme.test')
    const elsewhere = await member(
      acme.organization_id,
      'caio@acme.test',
      support.workspace_id,
    )

    const membershipsDeleted = await deleteWorkspaceMemberships.execute({
      workspace_id: sales.workspace_id,
    }, SYSTEM)

    expect(membershipsDeleted).toHaveLength(1)

    const live = await database.repository('iam_membership').findMany({ ...SYSTEM,
      where: (fields, { eq }) => eq(fields.organization_id, acme.organization_id),
    })

    expect(live.map((held) => held.membership_id).sort()).toEqual(
      [
        organizationWide.membership_id,
        elsewhere.membership_id,
      ].sort(),
    )
  })
})
