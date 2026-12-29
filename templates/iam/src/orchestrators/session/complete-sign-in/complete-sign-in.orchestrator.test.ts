import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { describe, expect, it, vi } from 'vitest'

import { CompleteSignInOrchestrator } from '@/orchestrators/session/complete-sign-in/index.js'
import type { GetSignInScopeUseCase } from '@/use-cases/membership/get-sign-in-scope/index.js'
import type { CompleteAuthorizationUseCase } from '@/use-cases/session/complete-authorization/index.js'
import type { GetSignInClientUseCase } from '@/use-cases/session/get-sign-in-client/index.js'

const SYSTEM = {
  reader: systemReader(),
}


// Loaded through the use-cases this composes, which the spec stands in for.
vi.mock('__SCOPE__/oauth-clients', () => ({
  getClient: () => undefined,
}))

const ANA: PrefixedId<'usr'> = 'usr_00UTbTGAj02vptbQdLyYx7M8'
// turystack:if sign_in_password
const CHANGED_AT = new Date('2026-09-02T10:00:00.000Z')
// turystack:end
const CALLBACK = {
  type: 'redirect',
  url: 'https://console.acme.test/callback?code=1',
}
const ACME: PrefixedId<'org'> = 'org_00UTbS6uO030GzsnP45TGzmy'

function completeSignIn(scope: {
  choose: boolean
  organization_id: PrefixedId<'org'> | null
// turystack:if workspaces
  workspace_id: PrefixedId<'wks'> | null
// turystack:end
}) {
  const readSignInClient = {
    execute: vi.fn().mockResolvedValue({
      organization_kind: 'customer',
    }),
  }
  const resolveSignIn = {
    execute: vi.fn().mockResolvedValue(scope),
  }
  const completeAuthorization = {
    execute: vi.fn().mockResolvedValue(CALLBACK),
  }

  return {
    completeAuthorization,
    completeSignIn: new CompleteSignInOrchestrator(
      readSignInClient as unknown as GetSignInClientUseCase,
      resolveSignIn as unknown as GetSignInScopeUseCase,
      completeAuthorization as unknown as CompleteAuthorizationUseCase,
    ),
    resolveSignIn,
  }
}

describe('CompleteSignInOrchestrator', () => {
  it('completes with the one organization the person holds for the client’s kind', async () => {
    const { completeAuthorization, completeSignIn: complete, resolveSignIn } =
      completeSignIn({
        choose: false,
        organization_id: ACME,
// turystack:if workspaces
        workspace_id: null,
// turystack:end
      })

    await expect(
      complete.execute({
        method: '__SESSION_METHOD__',
// turystack:if sign_in_password
        password_changed_at: CHANGED_AT,
// turystack:end
        transaction_id: 'transaction-1',
        user_id: ANA,
      }),
    ).resolves.toEqual(CALLBACK)
    expect(resolveSignIn.execute).toHaveBeenCalledWith({
      organization_kind: 'customer',
      user_id: ANA,
    }, SYSTEM)
    expect(completeAuthorization.execute).toHaveBeenCalledWith({
      choose: false,
      context: {
        method: '__SESSION_METHOD__',
        organization_id: ACME,
// turystack:if sign_in_password
        password_changed_at: '2026-09-02T10:00:00.000Z',
// turystack:end
// turystack:if workspaces
        workspace_id: null,
// turystack:end
      },
      transaction_id: 'transaction-1',
      user_id: ANA,
    })
  })

  it('sends a person with several organizations to choose, with only how they proved themselves', async () => {
    const { completeAuthorization, completeSignIn: complete } = completeSignIn({
      choose: true,
      organization_id: null,
// turystack:if workspaces
      workspace_id: null,
// turystack:end
    })

    await complete.execute({
      method: '__SESSION_METHOD__',
// turystack:if sign_in_password
      password_changed_at: null,
// turystack:end
      transaction_id: 'transaction-1',
      user_id: ANA,
    })

    expect(completeAuthorization.execute).toHaveBeenCalledWith({
      choose: true,
      context: {
        method: '__SESSION_METHOD__',
  // turystack:if sign_in_password
      password_changed_at: null,
// turystack:end
      },
      transaction_id: 'transaction-1',
      user_id: ANA,
    })
  })
})
