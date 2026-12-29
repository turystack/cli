import { Inject, Injectable } from '@nestjs/common'

import { ContextService } from '@turystack/nestjs-context'
import { OAuthService } from '@turystack/nestjs-oauth'

import type { SignInNextAction } from '@/entities/session/index.js'
import type { CompleteAuthorizationInput } from '@/use-cases/session/complete-authorization/complete-authorization.types.js'

@Injectable()
export class CompleteAuthorizationUseCase {
  constructor(
    @Inject(OAuthService)
    private readonly oauthService: OAuthService,
    @Inject(ContextService)
    private readonly contextService: ContextService,
  ) {}

  execute(input: CompleteAuthorizationInput): Promise<SignInNextAction> {
    if (input.choose) {
      return this.oauthService.identify(input.transaction_id, input.user_id, {
        context: input.context,
        step: 'organization',
      })
    }

    const request = this.contextService.get()

    return this.oauthService.completeAuthorization(
      input.transaction_id,
      input.user_id,
      {
        context: input.context,
        origin: {
          ip_address: request?.ipAddress ?? null,
          user_agent: request?.userAgent ?? null,
        },
      },
    )
  }
}
