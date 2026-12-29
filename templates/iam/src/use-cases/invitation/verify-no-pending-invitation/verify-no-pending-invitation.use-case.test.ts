// turystack:file-if company_invite_only
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { describe, expect } from 'vitest'

import { ClockService, ContextModule, systemReader } from '@turystack/nestjs-context'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'

import { iamExceptions } from '@/support/iam.exceptions.js'
import { SeedIam } from '@/support/iam.seed.js'

import { iamTables } from '@/database.tables.js'
import { Invitation, mockInvitedContact } from '@/entities/invitation/index.js'
import { VerifyNoPendingInvitationUseCase } from '@/use-cases/invitation/verify-no-pending-invitation/index.js'

const DAY = 86_400_000

const SYSTEM = {
  reader: systemReader(),
}

const databaseTest = withDatabase({
  imports: [
    PublisherTestingModule.register({
      project: 'iam',
    }),
    ContextModule.register(),
  ],
  providers: [
    VerifyNoPendingInvitationUseCase,
    SeedIam,
  ],
  relationsResolver: databaseRelations,
  schemaResolver: databaseSchema,
  seed: (database) => database.get(SeedIam).execute(),
  tables: iamTables,
})

async function invitedTo(
  database: DatabaseCase,
  slug: string,
  offer: {
    days: number
    status: 'pending' | 'revoked'
  },
) {
  const organization = await database.repository('iam_organization').insert({
    kind: 'customer',
    name: slug,
    slug,
  }, SYSTEM)
  const role = await database.repository('iam_role').findFirstOrThrow(
    { ...SYSTEM,
      where: (fields, { and, eq, isNull }) =>
        and(eq(fields.key, 'owner'), isNull(fields.organization_id)),
    },
    () => new Error('no shipped owner role'),
  )

  const invitation = await database.repository('iam_invitation').insert({
    ...mockInvitedContact(`${slug}@acme.test`),
    expires_at: new Date(database.get(ClockService).now().getTime() + offer.days * DAY),
    organization_id: organization.organization_id,
    role_id: role.role_id,
    status: offer.status,
    token_hash: Invitation.hashToken(slug),
    user_id: null,
// turystack:if workspaces
    workspace_id: null,
// turystack:end
  }, SYSTEM)

  return {
    except_invitation_id: invitation.invitation_id,
    organization_id: organization.organization_id,
  }
}

describe('VerifyNoPendingInvitationUseCase', () => {
  databaseTest('refuses the organization somebody can still join by an invitation', async ({ database }) => {
    const acme = await invitedTo(database, 'acme', {
      days: 1,
      status: 'pending',
    })

    await expect(
      database.get(VerifyNoPendingInvitationUseCase).execute({
        organization_id: acme.organization_id,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.invitationPending)
  })

  databaseTest('lets through the one being sent again', async ({ database }) => {
    const acme = await invitedTo(database, 'acme', {
      days: 1,
      status: 'pending',
    })

    await expect(
      database.get(VerifyNoPendingInvitationUseCase).execute(acme, SYSTEM),
    ).resolves.toBeUndefined()
  })

  databaseTest('lets through who has only a lapsed or a revoked one, whatever another organization has', async ({ database }) => {
    const lapsed = await invitedTo(database, 'lapsed', {
      days: -1,
      status: 'pending',
    })
    const revoked = await invitedTo(database, 'revoked', {
      days: 1,
      status: 'revoked',
    })
    const verify = database.get(VerifyNoPendingInvitationUseCase)

    await invitedTo(database, 'other', {
      days: 1,
      status: 'pending',
    })

    await expect(verify.execute({
      organization_id: lapsed.organization_id,
    }, SYSTEM)).resolves.toBeUndefined()
    await expect(verify.execute({
      organization_id: revoked.organization_id,
    }, SYSTEM)).resolves.toBeUndefined()
  })
})
