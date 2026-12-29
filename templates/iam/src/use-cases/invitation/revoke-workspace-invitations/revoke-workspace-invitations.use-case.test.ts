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
import {
  Invitation,
  mockInvitedContact,
} from '@/entities/invitation/index.js'
import { ClockService } from '@turystack/nestjs-context'

import { fixedClock } from '@turystack/nestjs-context/testing'
import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'

import { RevokeWorkspaceInvitationsUseCase } from '@/use-cases/invitation/revoke-workspace-invitations/index.js'
import {
  InvitationRevoked,
  mockInvitation,
} from '@/entities/invitation/index.js'
import type { PublisherService } from '@turystack/nestjs-events/publisher'

const SYSTEM = {
  reader: systemReader(),
}


const publisherService = {
  publish: vi.fn(),
} as unknown as PublisherService

const NOW = new Date('2026-09-07T09:41:00.000Z')

describe('RevokeWorkspaceInvitationsUseCase', () => {
  it('revokes every pending invitation into the workspace, now', async () => {
    const invitationRepository = fakeRepository<'iam_invitation'>({
      updateMany: [
        mockInvitation(),
      ],
    })
    const revokeWorkspaceInvitations = new RevokeWorkspaceInvitationsUseCase(
      invitationRepository,
      fixedClock(NOW),
      publisherService,
    )

    await revokeWorkspaceInvitations.execute({
      workspace_id: 'wks_00UTbSSHa02u9JdR1lZSjsKO',
    }, SYSTEM)

    const [query] =
      vi.mocked(invitationRepository.updateMany).mock.calls[0] ?? []

    expect(query?.data).toEqual({
      revoked_at: NOW,
      status: 'revoked',
    })
    expect(readQuery(query).where).toEqual({
      and: [
        {
          eq: [
            'workspace_id',
            'wks_00UTbSSHa02u9JdR1lZSjsKO',
          ],
        },
        {
          eq: [
            'status',
            'pending',
          ],
        },
      ],
    })
    expect(publisherService.publish).toHaveBeenCalledWith(
      InvitationRevoked,
      expect.objectContaining({
        invitation_id: 'ivt_00UTbTTDU02sfpk6uHV95NzM',
      }),
    )
  })
})

describe('RevokeWorkspaceInvitationsUseCase, on the database', () => {
  const DAY = 86_400_000

  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      RevokeWorkspaceInvitationsUseCase,
      SeedIam,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    seed: (database) => database.get(SeedIam).execute(),
    tables: iamTables,
  })

  let database: DatabaseCase
  let revokeWorkspaceInvitations: RevokeWorkspaceInvitationsUseCase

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

  function now() {
    return database.get(ClockService).now().getTime()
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

  async function invited(
    organizationId: PrefixedId<'org'>,
    email: string,
    offer: {
      expires_at?: Date
      status?: 'accepted' | 'expired' | 'pending' | 'revoked'
      workspace_id?: PrefixedId<'wks'> | null
    } = {},
  ) {
    return database.repository('iam_invitation').insert({
      ...mockInvitedContact(email),
      expires_at: offer.expires_at ?? new Date(now() + DAY),
      organization_id: organizationId,
      role_id: await shippedRole('member'),
      status: offer.status ?? 'pending',
      token_hash: Invitation.hashToken(`${organizationId}:${email}`),
      user_id: null,
      workspace_id: offer.workspace_id ?? null,
    }, SYSTEM)
  }

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    revokeWorkspaceInvitations = database.get(RevokeWorkspaceInvitationsUseCase)
  })

  databaseTest('revokes the workspace’s pending offers only', async () => {
    const acme = await organization('acme')
    const sales = await workspaceOf(acme.organization_id, 'sales')
    const support = await workspaceOf(acme.organization_id, 'support')
    const pending = await invited(acme.organization_id, 'ana@acme.test', {
      workspace_id: sales.workspace_id,
    })
    const elsewhere = await invited(acme.organization_id, 'bia@acme.test', {
      workspace_id: support.workspace_id,
    })
    const organizationWide = await invited(acme.organization_id, 'caio@acme.test')

    await revokeWorkspaceInvitations.execute({
      workspace_id: sales.workspace_id,
    }, SYSTEM)

    const statusOf = async (invitationId: PrefixedId<'ivt'>) =>
      (
        await database
          .repository('iam_invitation')
          .findByIdOrThrow(invitationId, () => new Error('gone'), SYSTEM)
      ).status

    expect(await statusOf(pending.invitation_id)).toBe('revoked')
    expect(await statusOf(elsewhere.invitation_id)).toBe('pending')
    expect(await statusOf(organizationWide.invitation_id)).toBe('pending')
  })
})
