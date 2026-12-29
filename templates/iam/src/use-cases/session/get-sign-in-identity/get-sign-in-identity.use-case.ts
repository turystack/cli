// turystack:file-if company
import { Inject, Injectable } from '@nestjs/common'

import { OAuthService } from '@turystack/nestjs-oauth'

import { getClient } from '__SCOPE__/oauth-clients'

import type { OrganizationKind } from '@/entities/organization/index.js'
import { type User, userSchema } from '@/entities/user/index.js'
import type { GetSignInIdentityInput } from '@/use-cases/session/get-sign-in-identity/get-sign-in-identity.types.js'

// Who proved themselves on the sign-in in progress, read from it and never from the request.
@Injectable()
export class GetSignInIdentityUseCase {
  constructor(
    @Inject(OAuthService)
    private readonly oauthService: OAuthService,
  ) {}

  async execute(input: GetSignInIdentityInput): Promise<{
    context: Record<string, string | null>
    organization_kind: OrganizationKind | null
    user_id: User['user_id']
  }> {
    const identification = await this.oauthService.readIdentification(
      input.transaction_id,
    )

    return {
      context: identification.context,
      organization_kind:
        getClient(identification.client_id)?.organizationKind ?? null,
      // Written by this domain at sign-in: a user id, checked at the edge.
      user_id: userSchema.shape.user_id.parse(identification.user_id),
    }
  }
}
