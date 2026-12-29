// turystack:file-if company
import { systemReader } from '@turystack/nestjs-context'
import { describe, expect, it, vi } from 'vitest'
import { ContextModule } from '@turystack/nestjs-context'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { iamTables } from '@/database.tables.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { SeedIam } from '@/support/iam.seed.js'

import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'

import { iamExceptions } from '@/support/iam.exceptions.js'

import {
  MembershipCreated,
  mockMembership,
} from '@/entities/membership/index.js'
import { CreateMembershipUseCase } from '@/use-cases/membership/create-membership/index.js'
import type { PublisherService } from '@turystack/nestjs-events/publisher'
import type { CreateMembershipInput } from '@/use-cases/membership/create-membership/create-membership.types.js'
import { mockUserContacts } from '@/entities/user/index.js'

const SYSTEM = {
  reader: systemReader(),
}


const publisherService = {
  publish: vi.fn(),
} as unknown as PublisherService

const input: CreateMembershipInput = {
  organization_id: 'org_00UTbS6uO030GzsnP45TGzmy',
  role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
  user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
}

function createMembership(member: boolean) {
  const membershipRepository = fakeRepository<'iam_membership'>({
    exists: member,
    insert: mockMembership(),
  })

  return {
    createMembership: new CreateMembershipUseCase(membershipRepository, publisherService),
    membershipRepository,
  }
}

describe('CreateMembershipUseCase', () => {
// turystack:if workspaces
  it('makes the person an active member of the whole organization when no workspace is named', async () => {
    const { createMembership: create, membershipRepository } =
      createMembership(false)

    const membership = await create.execute(input, SYSTEM)

    expect(membership).toEqual(mockMembership())
    expect(membershipRepository.insert).toHaveBeenCalledWith({
      ...input,
      status: 'active',
      workspace_id: null,
    }, SYSTEM)
    expect(
      readQuery(vi.mocked(membershipRepository.exists).mock.calls[0]?.[0])
        .where,
    ).toEqual({
      and: [
        {
          eq: [
            'user_id',
            input.user_id,
          ],
        },
        {
          eq: [
            'organization_id',
            input.organization_id,
          ],
        },
      ],
    })
    expect(publisherService.publish).toHaveBeenCalledWith(
      MembershipCreated,
      expect.objectContaining({
        membership_id: 'mbr_00UTbSdqC02wF1qAH06PRpRo',
      }),
    )
  })

  it('scopes the membership to the workspace named', async () => {
    const { createMembership: create, membershipRepository } =
      createMembership(false)

    await create.execute({
      ...input,
      workspace_id: 'wks_00UTbSSHa02u9JdR1lZSjsKO',
    }, SYSTEM)

    expect(
      vi.mocked(membershipRepository.insert).mock.calls[0]?.[0],
    ).toMatchObject({
      workspace_id: 'wks_00UTbSSHa02u9JdR1lZSjsKO',
    })
  })
// turystack:else
  it('makes the person an active member of the organization', async () => {
    const { createMembership: create, membershipRepository } =
      createMembership(false)

    const membership = await create.execute(input, SYSTEM)

    expect(membership).toEqual(mockMembership())
    expect(membershipRepository.insert).toHaveBeenCalledWith({
      ...input,
      status: 'active',
    }, SYSTEM)
    expect(
      readQuery(vi.mocked(membershipRepository.exists).mock.calls[0]?.[0])
        .where,
    ).toEqual({
      and: [
        {
          eq: [
            'user_id',
            input.user_id,
          ],
        },
        {
          eq: [
            'organization_id',
            input.organization_id,
          ],
        },
      ],
    })
    expect(publisherService.publish).toHaveBeenCalledWith(
      MembershipCreated,
      expect.objectContaining({
        membership_id: 'mbr_00UTbSdqC02wF1qAH06PRpRo',
      }),
    )
  })

// turystack:end

  it('refuses a person who already belongs to the organization, and writes nothing', async () => {
    const { createMembership: create, membershipRepository } =
      createMembership(true)

    await expect(create.execute(input, SYSTEM)).rejects.toThrow(
      iamExceptions.alreadyMember,
    )
    expect(membershipRepository.insert).not.toHaveBeenCalled()
  })
})

describe('CreateMembershipUseCase, on the database', () => {
  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      CreateMembershipUseCase,
      SeedIam,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let createMembership: CreateMembershipUseCase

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

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    createMembership = database.get(CreateMembershipUseCase)
  })

  databaseTest('stores the active membership, and refuses a second one in the same organization', async () => {
    const acme = await organization('acme')
    const ana = await person('ana@acme.test')
    const roleId = await shippedRole('member')

    const created = await createMembership.execute({
      organization_id: acme.organization_id,
      role_id: roleId,
      user_id: ana.user_id,
    }, SYSTEM)

    await expect(
      createMembership.execute({
        organization_id: acme.organization_id,
        role_id: roleId,
        user_id: ana.user_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.alreadyMember)
    expect(
      await database.repository('iam_membership').findById(created.membership_id, SYSTEM),
    ).toMatchObject({
      status: 'active',
      user_id: ana.user_id,
// turystack:if workspaces
      workspace_id: null,
// turystack:end
    })
  })

  databaseTest('lets the same person join another organization', async () => {
    const acme = await organization('acme')
    const globex = await organization('globex')
    const ana = await person('ana@acme.test')
    const roleId = await shippedRole('member')

    await createMembership.execute({
      organization_id: acme.organization_id,
      role_id: roleId,
      user_id: ana.user_id,
    }, SYSTEM)
    await createMembership.execute({
      organization_id: globex.organization_id,
      role_id: roleId,
      user_id: ana.user_id,
    }, SYSTEM)

    expect(
      await database.repository('iam_membership').findMany({ ...SYSTEM,
        where: (fields, { eq }) => eq(fields.user_id, ana.user_id),
      }),
    ).toHaveLength(2)
  })
})
