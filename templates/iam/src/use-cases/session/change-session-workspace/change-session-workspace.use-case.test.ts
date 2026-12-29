// turystack:file-if workspaces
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

import { ChangeSessionWorkspaceUseCase } from '@/use-cases/session/change-session-workspace/index.js'
import {
  mockSession,
  SessionWorkspaceChanged,
} from '@/entities/session/index.js'
import type { PublisherService } from '@turystack/nestjs-events/publisher'
import { mockUserContacts } from '@/entities/user/index.js'

const SYSTEM = {
  reader: systemReader(),
}


const publisherService = {
  publish: vi.fn(),
} as unknown as PublisherService

describe('ChangeSessionWorkspaceUseCase', () => {
  it('keeps the sessions in a workspace that goes on the whole of its organization', async () => {
    const sessionRepository = fakeRepository<'iam_session'>({
      updateMany: [
        mockSession(),
      ],
    })
    const clearSessionWorkspace = new ChangeSessionWorkspaceUseCase(sessionRepository, publisherService)

    await clearSessionWorkspace.execute({
      workspace_id: 'wks_00UTbSSHa02u9JdR1lZSjsKO',
    }, SYSTEM)

    const [argument] =
      vi.mocked(sessionRepository.updateMany).mock.calls[0] ?? []

    expect(argument?.data).toEqual({
      workspace_id: null,
    })
    expect(readQuery(argument).where).toEqual({
      eq: [
        'workspace_id',
        'wks_00UTbSSHa02u9JdR1lZSjsKO',
      ],
    })
    expect(publisherService.publish).toHaveBeenCalledWith(
      SessionWorkspaceChanged,
      expect.objectContaining({
        identifier: 'ses_00UTbTz3Q02vbMIZo4Vbukdc#2026-09-07T09:41:33.000Z',
      }),
    )
  })
})

describe('ChangeSessionWorkspaceUseCase, on the database', () => {
  const DAY = 86_400_000

  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      ChangeSessionWorkspaceUseCase,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    tables: iamTables,
  })

  let database: DatabaseCase
  let changeSessionWorkspace: ChangeSessionWorkspaceUseCase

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

  async function opened(
    userId: PrefixedId<'usr'>,
    refreshTokenHash: string,
    scope: {
      expires_at?: Date
      organization_id?: PrefixedId<'org'> | null
      status?: 'active' | 'expired' | 'revoked'
      workspace_id?: PrefixedId<'wks'> | null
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
      workspace_id: scope.workspace_id ?? null,
    }, SYSTEM)
  }

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    changeSessionWorkspace = database.get(ChangeSessionWorkspaceUseCase)
  })

  databaseTest('takes the workspace off every session in it, keeping their organization and other workspaces', async () => {
    const acme = await organization('acme')
    const sales = await workspaceOf(acme.organization_id, 'sales')
    const support = await workspaceOf(acme.organization_id, 'support')
    const ana = await person('ana@acme.test')
    const inside = await opened(ana.user_id, 'inside', {
      organization_id: acme.organization_id,
      workspace_id: sales.workspace_id,
    })
    const elsewhere = await opened(ana.user_id, 'elsewhere', {
      organization_id: acme.organization_id,
      workspace_id: support.workspace_id,
    })

    await changeSessionWorkspace.execute({
      workspace_id: sales.workspace_id,
    }, SYSTEM)

    expect(
      await database.repository('iam_session').findById(inside.session_id, SYSTEM),
    ).toMatchObject({
      organization_id: acme.organization_id,
      workspace_id: null,
    })
    expect(
      await database.repository('iam_session').findById(elsewhere.session_id, SYSTEM),
    ).toMatchObject({
      workspace_id: support.workspace_id,
    })
  })
})
