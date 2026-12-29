import { Inject, Injectable } from '@nestjs/common'

import { OAuthService } from '@turystack/nestjs-oauth'

import { getClient } from '__SCOPE__/oauth-clients'

import type { RoleAudience } from '@/entities/role/index.js'
import type { GetSignInClientInput } from '@/use-cases/session/get-sign-in-client/get-sign-in-client.types.js'

// The client of the sign-in in progress decides which role the person acts with.
@Injectable()
export class GetSignInClientUseCase {
  constructor(
    @Inject(OAuthService)
    private readonly oauthService: OAuthService,
  ) {}

  async execute(input: GetSignInClientInput): Promise<{
    role_audience: RoleAudience | null
  }> {
    const transaction = await this.oauthService.readTransaction(
      input.transaction_id,
    )

    return {
      role_audience: getClient(transaction.client_id)?.roleAudience ?? null,
    }
  }
}
