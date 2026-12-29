// turystack:file-if company
import { systemReader } from '@turystack/nestjs-context'
import type { PrefixedId } from '@turystack/fields'
import { describe, expect, it, vi } from 'vitest'

import { iamExceptions } from '@/support/iam.exceptions.js'

import { ChooseOrganizationOrchestrator } from '@/orchestrators/session/choose-organization/index.js'
import type { GetMembershipScopeUseCase } from '@/use-cases/membership/get-membership-scope/index.js'
import type { CompleteAuthorizationUseCase } from '@/use-cases/session/complete-authorization/index.js'
import type { GetSignInIdentityUseCase } from '@/use-cases/session/get-sign-in-identity/index.js'

const SYSTEM = {
  reader: systemReader(),
}


// Loaded through the use-cases this composes, which the spec stands in for.
vi.mock('__SCOPE__/oauth-clients', () => ({
  getClient: () => undefined,
}))

const ANA: PrefixedId<'usr'> = 'usr_00UTbTGAj02vptbQdLyYx7M8'
const CALLBACK = {
  type: 'redirect',
  url: 'https://console.acme.test/callback?code=1',
}
const ACME: PrefixedId<'org'> = 'org_00UTbS6uO030GzsnP45TGzmy'

function chooseOrganization(chosen: Promise<unknown>) {
  const readSignInIdentity = {
    execute: vi.fn().mockResolvedValue({
      context: {
        method: '__SESSION_METHOD__',
      },
      organization_kind: 'customer',
      user_id: ANA,
    }),
  }
  const chooseScope = {
    execute: vi.fn().mockReturnValue(chosen),
  }
  const completeAuthorization = {
    execute: vi.fn().mockResolvedValue(CALLBACK),
  }

  return {
    chooseOrganization: new ChooseOrganizationOrchestrator(
      readSignInIdentity as unknown as GetSignInIdentityUseCase,
      chooseScope as unknown as GetMembershipScopeUseCase,
      completeAuthorization as unknown as CompleteAuthorizationUseCase,
    ),
    chooseScope,
    completeAuthorization,
  }
}

describe('ChooseOrganizationOrchestrator', () => {
  it('scopes the person who proved themselves on the transaction, and completes with that scope', async () => {
    const { chooseOrganization: choose, chooseScope, completeAuthorization } =
      chooseOrganization(
        Promise.resolve({
          organization_id: ACME,
// turystack:if workspaces
          workspace_id: null,
// turystack:end
        }),
      )

    await expect(
      choose.execute({
        organization_id: ACME,
        transaction_id: 'transaction-1',
      }),
    ).resolves.toEqual(CALLBACK)
    expect(chooseScope.execute).toHaveBeenCalledWith({
      organization_id: ACME,
      organization_kind: 'customer',
      user_id: ANA,
    }, SYSTEM)
    expect(completeAuthorization.execute).toHaveBeenCalledWith({
      context: {
        method: '__SESSION_METHOD__',
        organization_id: ACME,
// turystack:if workspaces
        workspace_id: null,
// turystack:end
      },
      transaction_id: 'transaction-1',
      user_id: ANA,
    })
  })

  it('completes nothing for an organization out of the person’s scope', async () => {
    const { chooseOrganization: choose, completeAuthorization } =
      chooseOrganization(Promise.reject(new iamExceptions.outOfScope()))

    await expect(
      choose.execute({
        organization_id: ACME,
        transaction_id: 'transaction-1',
      }),
    ).rejects.toThrow(iamExceptions.outOfScope)
    expect(completeAuthorization.execute).not.toHaveBeenCalled()
  })
})
