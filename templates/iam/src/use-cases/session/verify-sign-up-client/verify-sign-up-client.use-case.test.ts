// turystack:file-if open_sign_up
import { describe, expect, it, vi } from 'vitest'

import type { OAuthService } from '@turystack/nestjs-oauth'

import { iamExceptions } from '@/support/iam.exceptions.js'

import { VerifySignUpClientUseCase } from '@/use-cases/session/verify-sign-up-client/index.js'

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

function admitSignUp(clientId: string) {
  const oauthService = {
    readTransaction: vi.fn().mockResolvedValue({
      client_id: clientId,
    }),
  }

  return {
    admitSignUp: new VerifySignUpClientUseCase(oauthService as unknown as OAuthService),
    oauthService,
  }
}

describe('VerifySignUpClientUseCase', () => {
  it('opens an account through the console, whose organizations a person founds', async () => {
    const { admitSignUp: admit, oauthService } = admitSignUp('console')

    await expect(
      admit.execute({
        transaction_id: 'transaction-1',
      }),
    ).resolves.toBeUndefined()
    expect(oauthService.readTransaction).toHaveBeenCalledWith('transaction-1')
  })

  it.each([
    'backoffice',
    'unknown',
  ])('refuses an account opened through the %s client', async (client) => {
    const { admitSignUp: admit } = admitSignUp(client)

    await expect(
      admit.execute({
        transaction_id: 'transaction-1',
      }),
    ).rejects.toThrow(iamExceptions.signUpClosed)
  })
})
