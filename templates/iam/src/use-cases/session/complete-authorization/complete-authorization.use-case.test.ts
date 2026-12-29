import { describe, expect, it, vi } from 'vitest'

import type { ContextService, RequestContext } from '@turystack/nestjs-context'
import type { OAuthService } from '@turystack/nestjs-oauth'

import { CompleteAuthorizationUseCase } from '@/use-cases/session/complete-authorization/index.js'

const CALLBACK = {
  type: 'redirect',
  url: 'https://console.acme.test/callback?code=1',
}

const CHOICE = {
  type: 'redirect',
  url: 'https://auth.acme.test/organization',
}

const REQUEST: RequestContext = {
  correlationId: 'request-1',
  ipAddress: '189.40.12.77',
  userAgent: 'Acme/1.0 (iPhone)',
}

function completeAuthorization(request: RequestContext | undefined = REQUEST) {
  const oauthService = {
    completeAuthorization: vi.fn().mockResolvedValue(CALLBACK),
    identify: vi.fn().mockResolvedValue(CHOICE),
  }

  return {
    complete: new CompleteAuthorizationUseCase(oauthService as unknown as OAuthService, {
      get: () => request,
    } as ContextService),
    oauthService,
  }
}

describe('CompleteAuthorizationUseCase', () => {
  it('completes the authorization with the scope the sign-in resolved and where it came from', async () => {
    const { complete, oauthService } = completeAuthorization()
    const context = {
      method: '__SESSION_METHOD__',
      organization_id: 'org_acme00000000000000000000',
// turystack:if workspaces
      workspace_id: null,
// turystack:end
    }

    await expect(
      complete.execute({
        context,
        transaction_id: 'transaction-1',
        user_id: 'usr_ana000000000000000000000',
      }),
    ).resolves.toEqual(CALLBACK)
    expect(oauthService.completeAuthorization).toHaveBeenCalledWith(
      'transaction-1',
      'usr_ana000000000000000000000',
      {
        context,
        origin: {
          ip_address: '189.40.12.77',
          user_agent: 'Acme/1.0 (iPhone)',
        },
      },
    )
    expect(oauthService.identify).not.toHaveBeenCalled()
  })

  it('sends the browser to choose the organization first', async () => {
    const { complete, oauthService } = completeAuthorization()

    await expect(
      complete.execute({
        choose: true,
        context: {
          method: '__SESSION_METHOD__',
        },
        transaction_id: 'transaction-1',
        user_id: 'usr_ana000000000000000000000',
      }),
    ).resolves.toEqual(CHOICE)
    expect(oauthService.identify).toHaveBeenCalledWith('transaction-1', 'usr_ana000000000000000000000', {
      context: {
        method: '__SESSION_METHOD__',
      },
      step: 'organization',
    })
    expect(oauthService.completeAuthorization).not.toHaveBeenCalled()
  })
})
