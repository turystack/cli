import { Inject, Injectable } from '@nestjs/common'

import { OAuthService } from '@turystack/nestjs-oauth'

import { getClient } from '__SCOPE__/oauth-clients'

import type { OrganizationKind } from '@/entities/organization/index.js'
import type { GetSignInClientInput } from '@/use-cases/session/get-sign-in-client/get-sign-in-client.types.js'

// The client of the sign-in in progress decides which organizations it acts for.
@Injectable()
export class GetSignInClientUseCase {
  constructor(
    @Inject(OAuthService)
    private readonly oauthService: OAuthService,
  ) {}

  async execute(input: GetSignInClientInput): Promise<{
    organization_kind: OrganizationKind | null
  }> {
    const transaction = await this.oauthService.readTransaction(
      input.transaction_id,
    )

    return {
      organization_kind:
        getClient(transaction.client_id)?.organizationKind ?? null,
    }
  }
}
