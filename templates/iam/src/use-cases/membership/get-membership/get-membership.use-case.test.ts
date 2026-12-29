// turystack:file-if workspaces
import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { assert, describe, expect, it, vi } from 'vitest'
import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'
import type { Actor } from '@/support/iam.authority.js'
import { iamExceptions } from '@/support/iam.exceptions.js'
import { MEMBER_RELATIONS, mockMembership } from '@/entities/membership/index.js'
import { PERMISSION_KEYS } from '@/entities/permission/index.js'
import { GetMembershipUseCase } from '@/use-cases/membership/get-membership/index.js'
import { ContextModule } from '@turystack/nestjs-context'
// turystack:if localized_content
import {
  CONTENT_REFERENCE_LOCALE,
  databaseRelations,
  databaseSchema,
} from '__SCOPE__/database'
// turystack:else
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
// turystack:end
import { SeedIam } from '@/support/iam.seed.js'
import { iamTables } from '@/database.tables.js'
// turystack:if localized_content
import { Role, mockShippedRoleTexts } from '@/entities/role/index.js'
// turystack:else
import { Role } from '@/entities/role/index.js'
// turystack:end
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { mockUserContacts } from '@/entities/user/index.js'

const SYSTEM = {
  reader: systemReader(),
}


const ORGANIZATION_ID: PrefixedId<'org'> = 'org_00UTbS6uO030GzsnP45TGzmy'
const MEMBERSHIP_ID: PrefixedId<'mbr'> = 'mbr_00UTbSdqC02wF1qAH06PRpRo'
const CONSOLE_KEYS = PERMISSION_KEYS.filter((key) => key.startsWith('console:'))

const admin: Actor = {
  permissions: CONSOLE_KEYS,
  user_id: 'usr_00UTbTGAj02vptbQdLyYx7Ob',
}

function ownerWithRelations(owners: number) {
  return Object.assign(mockMembership(), {
    organization: {
      memberships: Array.from(
        {
          length: owners,
        },
        () => ({
          role: {
            key: 'owner',
            organization_id: null,
          },
          status: 'active' as const,
          workspace_id: null,
        }),
      ),
    },
    role: {
      key: 'owner',
      name: 'Owner',
      organization_id: null,
      role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
      role_permissions: CONSOLE_KEYS.map((key) => ({
        permission: {
          key,
        },
      })),
    },
    user: {
// turystack:if email_required
      email: 'ana@acme.test',
// turystack:else
      phone: '+5511998877665',
// turystack:end
      name: 'Ana Ribeiro',
      user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
    },
    workspace: null,
  })
}

describe('GetMembershipUseCase', () => {
  it('describes the member of the organization with what the actor may do to them', async () => {
    const membershipRepository = fakeRepository<'iam_membership'>({
      findFirstOrThrow: ownerWithRelations(1),
    })
    const getMember = new GetMembershipUseCase(membershipRepository)

    const member = await getMember.execute({
      actor: admin,
      membership_id: MEMBERSHIP_ID,
      organization_id: ORGANIZATION_ID,
    }, SYSTEM)

    const [query, notFound] =
      vi.mocked(membershipRepository.findFirstOrThrow).mock.calls[0] ?? []

    expect(member).toMatchObject({
      membership_id: MEMBERSHIP_ID,
      role: {
        key: 'owner',
        name: 'Owner',
      },
      user: {
// turystack:if email_required
        email: 'ana@acme.test',
// turystack:else
        phone: '+5511998877665',
// turystack:end
        name: 'Ana Ribeiro',
      },
      workspace: null,
    })
    expect(member.can.delete).toEqual({
      allowed: false,
      reason: iamExceptions.lastOwner.code,
    })
    expect(readQuery(query).where).toEqual({
      and: [
        {
          eq: [
            'membership_id',
            MEMBERSHIP_ID,
          ],
        },
        {
          eq: [
            'organization_id',
            ORGANIZATION_ID,
          ],
        },
      ],
    })
    expect(query?.with).toBe(MEMBER_RELATIONS)
    expect((notFound as () => Error)()).toBeInstanceOf(
      iamExceptions.membershipNotFound,
    )
  })

  it('lets the actor remove one of several owners', async () => {
    const membershipRepository = fakeRepository<'iam_membership'>({
      findFirstOrThrow: ownerWithRelations(2),
    })
    const getMember = new GetMembershipUseCase(membershipRepository)

    const member = await getMember.execute({
      actor: admin,
      membership_id: MEMBERSHIP_ID,
      organization_id: ORGANIZATION_ID,
    }, SYSTEM)

    expect(member.can.delete).toMatchObject({
      allowed: true,
    })
  })
})

describe('GetMembershipUseCase, on the database', () => {
  // What an owner holds once seeded: the console's keys and the profile pair of
  // every audience organizations serve.
  const OWNER_KEYS = Role.grantedKeys(
    PERMISSION_KEYS.filter((key) => key.startsWith('console:')),
  )

  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      GetMembershipUseCase,
      SeedIam,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let getMember: GetMembershipUseCase

  async function shippedRole(key: string) {
    const role = await database.repository('iam_role').findFirst({ ...SYSTEM,
      where: (fields, { and, eq, isNull }) =>
        and(eq(fields.key, key), isNull(fields.organization_id)),
    })

    assert(role, `no shipped role ${key}`)

        return role.role_id
  }

  async function person(email: string) {
    return database.repository('iam_user').insert({
      ...mockUserContacts(email),
      name: email.split('@')[0] ?? email,
    }, SYSTEM)
  }


  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    getMember = database.get(GetMembershipUseCase)
  })

  databaseTest('reads the member with their person, role grants, workspace and the organization’s owners in one statement', async () => {
    const organization = await database.repository('iam_organization').insert({
      kind: 'customer',
      name: 'Acme',
      slug: 'acme',
      status: 'active',
      workspace_mode: 'multi',
    }, SYSTEM)
    const workspace = await database.repository('iam_workspace').insert({
      is_default: false,
      name: 'Operações',
      organization_id: organization.organization_id,
      slug: 'operacoes',
    }, SYSTEM)
    const ana = await person('ana@acme.test')
    const bia = await person('bia@acme.test')
    const caio = await person('caio@acme.test')
    const owner = await shippedRole('owner')

    const held = await database.repository('iam_membership').insert({
      organization_id: organization.organization_id,
      role_id: owner,
      status: 'active',
      user_id: ana.user_id,
      workspace_id: null,
    }, SYSTEM)
    await database.repository('iam_membership').insert({
      organization_id: organization.organization_id,
      role_id: owner,
      status: 'suspended',
      user_id: bia.user_id,
      workspace_id: null,
    }, SYSTEM)
    const scoped = await database.repository('iam_membership').insert({
      organization_id: organization.organization_id,
      role_id: await shippedRole('member'),
      status: 'active',
      user_id: caio.user_id,
      workspace_id: workspace.workspace_id,
    }, SYSTEM)

    const owners = await getMember.execute({
      actor: {
        permissions: OWNER_KEYS,
        user_id: caio.user_id,
      },
      membership_id: held.membership_id,
      organization_id: organization.organization_id,
    }, SYSTEM)
    const member = await getMember.execute({
      actor: {
        permissions: OWNER_KEYS,
        user_id: ana.user_id,
      },
      membership_id: scoped.membership_id,
      organization_id: organization.organization_id,
    }, SYSTEM)

    expect(owners).toMatchObject({
      role: {
        key: 'owner',
// turystack:if localized_content
        name: mockShippedRoleTexts().get('owner')?.name[
          CONTENT_REFERENCE_LOCALE
        ],
// turystack:else
        name: 'Owner',
// turystack:end
        role_id: owner,
      },
      user: {
// turystack:if email_required
        email: 'ana@acme.test',
// turystack:else
        phone: ana.phone,
// turystack:end
        user_id: ana.user_id,
      },
      workspace: null,
    })
    expect(owners.can.delete).toEqual({
      allowed: false,
      reason: iamExceptions.lastOwner.code,
    })
    expect(member.workspace).toEqual({
      name: 'Operações',
      workspace_id: workspace.workspace_id,
    })
    expect(member.can.delete).toMatchObject({
      allowed: true,
    })
  })

  databaseTest('answers not found for a membership of another organization', async () => {
    const acme = await database.repository('iam_organization').insert({
      kind: 'customer',
      name: 'Acme',
      slug: 'acme',
      status: 'active',
      workspace_mode: 'single',
    }, SYSTEM)
    const globex = await database.repository('iam_organization').insert({
      kind: 'customer',
      name: 'Globex',
      slug: 'globex',
      status: 'active',
      workspace_mode: 'single',
    }, SYSTEM)
    const ana = await person('ana@acme.test')
    const held = await database.repository('iam_membership').insert({
      organization_id: globex.organization_id,
      role_id: await shippedRole('owner'),
      status: 'active',
      user_id: ana.user_id,
      workspace_id: null,
    }, SYSTEM)

    await expect(
      getMember.execute({
        actor: {
          permissions: OWNER_KEYS,
          user_id: ana.user_id,
        },
        membership_id: held.membership_id,
        organization_id: acme.organization_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.membershipNotFound)
  })
})
