import { describe, expect, it, vi } from 'vitest'

import type { OAuthService } from '@turystack/nestjs-oauth'

import { iamExceptions } from '@/support/iam.exceptions.js'

import { VerifyInvitationClientUseCase } from '@/use-cases/invitation/verify-invitation-client/index.js'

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

function verifyInvitationClient(clientId: string) {
  const oauthService = {
    readTransaction: vi.fn().mockResolvedValue({
      client_id: clientId,
    }),
  }

  return {
    oauthService,
    verifyInvitationClient: new VerifyInvitationClientUseCase(
      oauthService as unknown as OAuthService,
    ),
  }
}

describe('VerifyInvitationClientUseCase', () => {
  it('admits an invitation accepted on the way into the backoffice', async () => {
    const { oauthService, verifyInvitationClient: verify } =
      verifyInvitationClient('backoffice')

    await expect(
      verify.execute({
        transaction_id: 'transaction-1',
      }),
    ).resolves.toBeUndefined()
    expect(oauthService.readTransaction).toHaveBeenCalledWith('transaction-1')
  })

  it.each([
    'customer',
    'unknown',
  ])('refuses one accepted through the %s client', async (client) => {
    const { verifyInvitationClient: verify } = verifyInvitationClient(client)

    await expect(
      verify.execute({
        transaction_id: 'transaction-1',
      }),
    ).rejects.toThrow(iamExceptions.invitationOutsideClient)
  })
})
