// turystack:file-if company
import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { describe, expect, it, vi } from 'vitest'
import { ContextModule } from '@turystack/nestjs-context'
import { PublisherTestingModule } from '@turystack/nestjs-events/testing'
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { iamTables } from '@/database.tables.js'
import { type DatabaseCase, withDatabase } from '@turystack/nestjs-testing/database'
import { ClockService } from '@turystack/nestjs-context'

import { fakeRepository, readQuery } from '@turystack/nestjs-database/testing'

import { ChangeSessionOrganizationUseCase } from '@/use-cases/session/change-session-organization/index.js'
import {
  mockSession,
  SessionOrganizationChanged,
} from '@/entities/session/index.js'
import type { PublisherService } from '@turystack/nestjs-events/publisher'
import { mockUserContacts } from '@/entities/user/index.js'

const SYSTEM = {
  reader: systemReader(),
}


const publisherService = {
  publish: vi.fn(),
} as unknown as PublisherService

describe('ChangeSessionOrganizationUseCase', () => {
  it('keeps the sessions acting for an organization that goes signed in, for none', async () => {
    const sessionRepository = fakeRepository<'iam_session'>({
      updateMany: [
        mockSession(),
      ],
    })
    const clearSessionOrganization = new ChangeSessionOrganizationUseCase(
      sessionRepository,
      publisherService,
    )

    await clearSessionOrganization.execute({
      organization_id: 'org_00UTbS6uO030GzsnP45TGzmy',
    }, SYSTEM)

    const [argument] =
      vi.mocked(sessionRepository.updateMany).mock.calls[0] ?? []

    expect(argument?.data).toEqual({
      organization_id: null,
// turystack:if workspaces
      workspace_id: null,
// turystack:end
    })
    expect(readQuery(argument).where).toEqual({
      eq: [
        'organization_id',
        'org_00UTbS6uO030GzsnP45TGzmy',
      ],
    })
    expect(publisherService.publish).toHaveBeenCalledWith(
      SessionOrganizationChanged,
      expect.objectContaining({
        identifier: 'ses_00UTbTz3Q02vbMIZo4Vbukdc#2026-09-07T09:41:33.000Z',
      }),
    )
  })
})

describe('ChangeSessionOrganizationUseCase, on the database', () => {
  const DAY = 86_400_000

  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      ChangeSessionOrganizationUseCase,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    tables: iamTables,
  })

  let database: DatabaseCase
  let changeSessionOrganization: ChangeSessionOrganizationUseCase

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

// turystack:if workspaces
  async function workspaceOf(organizationId: PrefixedId<'org'>, slug: string) {
    return database.repository('iam_workspace').insert({
      is_default: false,
      name: slug,
      organization_id: organizationId,
      slug,
    }, SYSTEM)
  }
// turystack:end

  function now() {
    return database.get(ClockService).now().getTime()
  }

  async function opened(
    userId: PrefixedId<'usr'>,
    refreshTokenHash: string,
    scope: {
      expires_at?: Date
      organization_id?: PrefixedId<'org'> | null
      status?: 'active' | 'expired' | 'revoked'
// turystack:if workspaces
      workspace_id?: PrefixedId<'wks'> | null
// turystack:end
    } = {},
  ) {
    return database.repository('iam_session').insert({
      client: 'console',
      expires_at: scope.expires_at ?? new Date(now() + DAY),
      last_used_at: new Date(now()),
      method: '__SESSION_METHOD__',
      organization_id: scope.organization_id ?? null,
      refresh_token_hash: refreshTokenHash,
      status: scope.status ?? 'active',
      user_id: userId,
// turystack:if workspaces
      workspace_id: scope.workspace_id ?? null,
// turystack:end
    }, SYSTEM)
  }

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    changeSessionOrganization = database.get(ChangeSessionOrganizationUseCase)
  })

// turystack:if workspaces
  databaseTest('takes the organization and its workspace off every session in it, and no other', async () => {
    const acme = await organization('acme')
    const globex = await organization('globex')
    const sales = await workspaceOf(acme.organization_id, 'sales')
    const ana = await person('ana@acme.test')
    const inside = await opened(ana.user_id, 'inside', {
      organization_id: acme.organization_id,
      workspace_id: sales.workspace_id,
    })
    const elsewhere = await opened(ana.user_id, 'elsewhere', {
      organization_id: globex.organization_id,
    })

    await changeSessionOrganization.execute({
      organization_id: acme.organization_id,
    }, SYSTEM)

    expect(
      await database.repository('iam_session').findById(inside.session_id, SYSTEM),
    ).toMatchObject({
      organization_id: null,
      workspace_id: null,
    })
    expect(
      await database.repository('iam_session').findById(elsewhere.session_id, SYSTEM),
    ).toMatchObject({
      organization_id: globex.organization_id,
    })
  })
// turystack:else
  databaseTest('takes the organization off every session in it, and no other', async () => {
    const acme = await organization('acme')
    const globex = await organization('globex')
    const ana = await person('ana@acme.test')
    const inside = await opened(ana.user_id, 'inside', {
      organization_id: acme.organization_id,
    })
    const elsewhere = await opened(ana.user_id, 'elsewhere', {
      organization_id: globex.organization_id,
    })

    await changeSessionOrganization.execute({
      organization_id: acme.organization_id,
    }, SYSTEM)

    expect(
      await database.repository('iam_session').findById(inside.session_id, SYSTEM),
    ).toMatchObject({
      organization_id: null,
    })
    expect(
      await database.repository('iam_session').findById(elsewhere.session_id, SYSTEM),
    ).toMatchObject({
      organization_id: globex.organization_id,
    })
  })
// turystack:end
})
