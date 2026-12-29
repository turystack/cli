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

import { fakeRepository } from '@turystack/nestjs-database/testing'

import { iamExceptions } from '@/support/iam.exceptions.js'

import {
  mockSession,
  SessionScopeChanged,
} from '@/entities/session/index.js'
import { ChangeSessionScopeUseCase } from '@/use-cases/session/change-session-scope/index.js'
import type { PublisherService } from '@turystack/nestjs-events/publisher'
import { mockUserContacts } from '@/entities/user/index.js'

const SYSTEM = {
  reader: systemReader(),
}


const publisherService = {
  publish: vi.fn(),
} as unknown as PublisherService

const ANA: PrefixedId<'usr'> = 'usr_00UTbTGAj02vptbQdLyYx7M8'
const SESSION_ID: PrefixedId<'ses'> = 'ses_00UTbTz3Q02vbMIZo4Vbukdc'
const GLOBEX: PrefixedId<'org'> = 'org_00UTbS6uO030GzsnP45TGzmz'

function rescopeSession() {
  const sessionRepository = fakeRepository<'iam_session'>({
    findByIdOrThrow: mockSession(),
    updateById: mockSession({
      organization_id: GLOBEX,
    }),
  })

  return {
    rescopeSession: new ChangeSessionScopeUseCase(sessionRepository, publisherService),
    sessionRepository,
  }
}

describe('ChangeSessionScopeUseCase', () => {
  it('moves the person’s own session to the scope chosen', async () => {
    const { rescopeSession: rescope, sessionRepository } = rescopeSession()

    const session = await rescope.execute({
      organization_id: GLOBEX,
      session_id: SESSION_ID,
      user_id: ANA,
      workspace_id: null,
    }, SYSTEM)

    const notFound = vi.mocked(sessionRepository.findByIdOrThrow).mock
      .calls[0]?.[1] as () => Error

    expect(session.organization_id).toBe(GLOBEX)
    expect(sessionRepository.updateById).toHaveBeenCalledWith(SESSION_ID, {
      organization_id: GLOBEX,
      workspace_id: null,
    }, SYSTEM)
    expect(notFound()).toBeInstanceOf(iamExceptions.sessionNotFound)
    expect(publisherService.publish).toHaveBeenCalledWith(
      SessionScopeChanged,
      expect.objectContaining({
        identifier: 'ses_00UTbTz3Q02vbMIZo4Vbukdc#2026-09-07T09:41:33.000Z',
      }),
    )
  })

  it('answers not found for a session of someone else, and writes nothing', async () => {
    const { rescopeSession: rescope, sessionRepository } = rescopeSession()

    await expect(
      rescope.execute({
        organization_id: GLOBEX,
        session_id: SESSION_ID,
        user_id: 'usr_00UTbTGAj02vptbQdLyYx7Ob',
        workspace_id: null,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.sessionNotFound)
    expect(sessionRepository.updateById).not.toHaveBeenCalled()
  })
})

describe('ChangeSessionScopeUseCase, on the database', () => {
  const DAY = 86_400_000

  const databaseTest = withDatabase({
    imports: [
      PublisherTestingModule.register({
        project: 'iam',
      }),
      ContextModule.register(),
    ],
    providers: [
      ChangeSessionScopeUseCase,
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    tables: iamTables,
  })

  let database: DatabaseCase
  let changeSessionScope: ChangeSessionScopeUseCase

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
    changeSessionScope = database.get(ChangeSessionScopeUseCase)
  })

  databaseTest('moves the person’s own session into the organization and workspace chosen', async () => {
    const acme = await organization('acme')
    const sales = await workspaceOf(acme.organization_id, 'sales')
    const ana = await person('ana@acme.test')
    const session = await opened(ana.user_id, 'ana-session')

    await changeSessionScope.execute({
      organization_id: acme.organization_id,
      session_id: session.session_id,
      user_id: ana.user_id,
      workspace_id: sales.workspace_id,
    }, SYSTEM)

    expect(
      await database.repository('iam_session').findById(session.session_id, SYSTEM),
    ).toMatchObject({
      organization_id: acme.organization_id,
      workspace_id: sales.workspace_id,
    })
  })

  databaseTest('answers not found for someone else’s session, and leaves it as it was', async () => {
    const acme = await organization('acme')
    const ana = await person('ana@acme.test')
    const bia = await person('bia@acme.test')
    const session = await opened(bia.user_id, 'bia-session')

    await expect(
      changeSessionScope.execute({
        organization_id: acme.organization_id,
        session_id: session.session_id,
        user_id: ana.user_id,
        workspace_id: null,
      }, SYSTEM),
    ).rejects.toThrow(iamExceptions.sessionNotFound)
    expect(
      await database.repository('iam_session').findById(session.session_id, SYSTEM),
    ).toMatchObject({
      organization_id: null,
    })
  })
})
