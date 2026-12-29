import { describe, expect, it, vi } from 'vitest'

import type { OAuthService } from '@turystack/nestjs-oauth'

import { GetSignInClientUseCase } from '@/use-cases/session/get-sign-in-client/index.js'

vi.mock('__SCOPE__/oauth-clients', () => ({
  getClient: (id: string) =>
    (
      ({
        backoffice: {
          organizationKind: 'platform',
        },
        console: {
          organizationKind: 'customer',
        },
      }) as Record<
        string,
        {
          organizationKind: 'customer' | 'platform'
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
      'console',
      'customer',
    ],
    [
      'backoffice',
      'platform',
    ],
  ])('reads that a %s sign-in acts for a %s organization', async (client, kind) => {
    const { oauthService, readSignInClient: read } = readSignInClient(client)

    await expect(
      read.execute({
        transaction_id: 'transaction-1',
      }),
    ).resolves.toEqual({
      organization_kind: kind,
    })
    expect(oauthService.readTransaction).toHaveBeenCalledWith('transaction-1')
  })

  it('acts for no organization through a client the registry does not know', async () => {
    const { readSignInClient: read } = readSignInClient('unknown')

    await expect(
      read.execute({
        transaction_id: 'transaction-1',
      }),
    ).resolves.toEqual({
      organization_kind: null,
    })
  })
})
