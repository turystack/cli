// turystack:file-if open_sign_up
import { Inject, Injectable } from '@nestjs/common'

import { OAuthService } from '@turystack/nestjs-oauth'

import { getClient } from '__SCOPE__/oauth-clients'

import { Organization } from '@/entities/organization/index.js'
import type { VerifySignUpClientInput } from '@/use-cases/session/verify-sign-up-client/verify-sign-up-client.types.js'

@Injectable()
export class VerifySignUpClientUseCase {
  constructor(
    @Inject(OAuthService)
    private readonly oauthService: OAuthService,
  ) {}

  async execute(input: VerifySignUpClientInput): Promise<void> {
    const transaction = await this.oauthService.readTransaction(
      input.transaction_id,
    )
    const kind = getClient(transaction.client_id)?.organizationKind ?? null

    Organization.checkIfFoundableThrough(kind)
  }
}
