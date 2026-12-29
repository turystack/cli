import { describe, expect, it, vi } from 'vitest'

import type { OAuthService } from '@turystack/nestjs-oauth'

import { GetSignInClientUseCase } from '@/use-cases/session/get-sign-in-client/index.js'

vi.mock('__SCOPE__/oauth-clients', () => ({
  getClient: (id: string) =>
    (
      ({
        backoffice: {
          roleAudience: 'platform',
        },
        customer: {
          roleAudience: 'customer',
        },
      }) as Record<
        string,
        {
          roleAudience: 'customer' | 'platform'
        }
      >
    )[id],
}))

function readSignInClient(clientId: string) {
  const oauthService = {
    readTransaction: vi.fn().mockResolvedValue({
      client_id: clientId,
    }),
  }

  return {
    oauthService,
    readSignInClient: new GetSignInClientUseCase(
      oauthService as unknown as OAuthService,
    ),
  }
}

describe('GetSignInClientUseCase', () => {
  it.each([
    [
      'customer',
      'customer',
    ],
    [
      'backoffice',
      'platform',
    ],
  ])('reads that a %s sign-in asks for a %s role', async (client, kind) => {
    const { oauthService, readSignInClient: read } = readSignInClient(client)

    await expect(
      read.execute({
        transaction_id: 'transaction-1',
      }),
    ).resolves.toEqual({
      role_audience: kind,
    })
    expect(oauthService.readTransaction).toHaveBeenCalledWith('transaction-1')
  })

  it('asks for no role through a client the registry does not know', async () => {
    const { readSignInClient: read } = readSignInClient('unknown')

    await expect(
      read.execute({
        transaction_id: 'transaction-1',
      }),
    ).resolves.toEqual({
      role_audience: null,
    })
  })
})
