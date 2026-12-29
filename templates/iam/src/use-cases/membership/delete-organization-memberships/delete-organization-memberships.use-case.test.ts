// turystack:file-if company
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

import { DeleteOrganizationMembershipsUseCase } from '@/use-cases/membership/delete-organization-memberships/index.js'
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

describe('DeleteOrganizationMembershipsUseCase', () => {
  it('soft deletes every membership of the organization', async () => {
    const membershipRepository = fakeRepository<'iam_membership'>({
      softDeleteMany: [
        mockMembership(),
      ],
    })
    const removeOrganizationMemberships = new DeleteOrganizationMembershipsUseCase(
      membershipRepository,
      publisherService,
    )

    await removeOrganizationMemberships.execute({
      organization_id: 'org_00UTbS6uO030GzsnP45TGzmy',
    }, SYSTEM)

    expect(
      readQuery(
        vi.mocked(membershipRepository.softDeleteMany).mock.calls[0]?.[0],
      ).where,
    ).toEqual({
      eq: [
        'organization_id',
        'org_00UTbS6uO030GzsnP45TGzmy',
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

describe('DeleteOrganizationMembershipsUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      DeleteOrganizationMembershipsUseCase,
      SeedIam,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let deleteOrganizationMemberships: DeleteOrganizationMembershipsUseCase

  async function organization(slug: string) {
    return database.repository('iam_organization').insert({
      kind: 'customer',
      name: `Acme ${slug}`,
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
// turystack:if workspaces
    workspaceId: PrefixedId<'wks'> | null = null,
// turystack:end
  ) {
    const user = await person(email)

    return database.repository('iam_membership').insert({
      organization_id: organizationId,
      role_id: await shippedRole('member'),
      status: 'active',
      user_id: user.user_id,
// turystack:if workspaces
      workspace_id: workspaceId,
// turystack:end
    }, SYSTEM)
  }

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    deleteOrganizationMemberships = database.get(DeleteOrganizationMembershipsUseCase)
  })

  databaseTest('soft deletes every membership of the organization, and no other organization’s', async () => {
    const acme = await organization('acme')
    const globex = await organization('globex')

    await member(acme.organization_id, 'ana@acme.test')
    await member(acme.organization_id, 'bia@acme.test')
    const kept = await member(globex.organization_id, 'caio@globex.test')

    const membershipsDeleted = await deleteOrganizationMemberships.execute({
      organization_id: acme.organization_id,
    }, SYSTEM)

    expect(membershipsDeleted).toHaveLength(2)

    const live = await database.repository('iam_membership').findMany(SYSTEM)
    const removed = await database.repository('iam_membership').findMany({ ...SYSTEM,
      where: (fields, { eq }) => eq(fields.organization_id, acme.organization_id),
      withDeleted: true,
    })

    expect(live.map((held) => held.membership_id)).toEqual([
      kept.membership_id,
    ])
    expect(removed).toHaveLength(2)
  })
})
