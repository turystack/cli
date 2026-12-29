// turystack:file-if company
import { describe, expect, it, vi } from 'vitest'

import type { OAuthService } from '@turystack/nestjs-oauth'

import { GetSignInIdentityUseCase } from '@/use-cases/session/get-sign-in-identity/index.js'

vi.mock('__SCOPE__/oauth-clients', () => ({
  getClient: (id: string) =>
    id === 'console'
      ? {
          organizationKind: 'customer',
        }
      : undefined,
}))

function readSignInIdentity(clientId: string) {
  const oauthService = {
    readIdentification: vi.fn().mockResolvedValue({
      client_id: clientId,
      context: {
        method: '__SESSION_METHOD__',
      },
      user_id: 'usr_ana000000000000000000000',
    }),
  }

  return new GetSignInIdentityUseCase(oauthService as unknown as OAuthService)
}

describe('GetSignInIdentityUseCase', () => {
  it('reads who proved themselves, how, and what the client acts for', async () => {
    await expect(
      readSignInIdentity('console').execute({
        transaction_id: 'transaction-1',
      }),
    ).resolves.toEqual({
      context: {
        method: '__SESSION_METHOD__',
      },
      organization_kind: 'customer',
      user_id: 'usr_ana000000000000000000000',
    })
  })

  it('acts for no organization through a client the registry does not know', async () => {
    await expect(
      readSignInIdentity('unknown').execute({
        transaction_id: 'transaction-1',
      }),
    ).resolves.toMatchObject({
      organization_kind: null,
    })
  })
})
