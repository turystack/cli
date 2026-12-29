import { Inject, Injectable } from '@nestjs/common'

import { OAuthService } from '@turystack/nestjs-oauth'

import { getClient } from '__SCOPE__/oauth-clients'

import { Invitation } from '@/entities/invitation/index.js'
import type { VerifyInvitationClientInput } from '@/use-cases/invitation/verify-invitation-client/verify-invitation-client.types.js'

// An invitation is to the team, so it is accepted only on the way into the team's application.
@Injectable()
export class VerifyInvitationClientUseCase {
  constructor(
    @Inject(OAuthService)
    private readonly oauthService: OAuthService,
  ) {}

  async execute(input: VerifyInvitationClientInput): Promise<void> {
    const transaction = await this.oauthService.readTransaction(
      input.transaction_id,
    )

    Invitation.checkIfServedBy(
      getClient(transaction.client_id)?.roleAudience ?? null,
    )
  }
}
