import { describe, expect, it, vi } from 'vitest'

import type { ContextService, RequestContext } from '@turystack/nestjs-context'
import type { OAuthService } from '@turystack/nestjs-oauth'

import { CompleteAuthorizationUseCase } from '@/use-cases/session/complete-authorization/index.js'

const CALLBACK = {
  type: 'redirect',
  url: 'https://app.acme.test/callback?code=1',
}

const REQUEST: RequestContext = {
  correlationId: 'request-1',
  ipAddress: '189.40.12.77',
  userAgent: 'Acme/1.0 (iPhone)',
}

function completeAuthorization(request: RequestContext | undefined = REQUEST) {
  const oauthService = {
    completeAuthorization: vi.fn().mockResolvedValue(CALLBACK),
  }

  return {
    complete: new CompleteAuthorizationUseCase(oauthService as unknown as OAuthService, {
      get: () => request,
    } as ContextService),
    oauthService,
  }
}

describe('CompleteAuthorizationUseCase', () => {
  it('completes the authorization with what the sign-in proved and where it came from', async () => {
    const { complete, oauthService } = completeAuthorization()
    const context = {
      method: '__SESSION_METHOD__',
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
  })

})
