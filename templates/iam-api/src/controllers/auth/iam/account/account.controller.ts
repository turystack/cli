// turystack:file-if sign_up_form
import { Body, Header, Headers, Inject } from '@nestjs/common'

import { Public } from '@turystack/nestjs-access'
import { I18nService } from '@turystack/nestjs-i18n'
import { OAuthService } from '@turystack/nestjs-oauth'
import { nextActionResponseSchema } from '@turystack/nestjs-oauth/contract'
import { Controller, Route } from '@turystack/nestjs-server'

import { CompleteSignInOrchestrator, SignUpOrchestrator } from '__SCOPE__/iam'

import type { NextActionResponse } from '@/controllers/auth/iam/session/session.controller.contract.js'
import { type SignUpBody, signUpBody } from './account.controller.contract.js'

@Controller({
  prefix: 'auth',
  tag: 'User',
})
export class AccountController {
  constructor(
    @Inject(OAuthService)
    private readonly oauthService: OAuthService,
    @Inject(SignUpOrchestrator)
    private readonly signUpOrchestrator: SignUpOrchestrator,
    @Inject(I18nService)
    private readonly i18nService: I18nService,
    @Inject(CompleteSignInOrchestrator)
    private readonly completeSignInOrchestrator: CompleteSignInOrchestrator,
  ) {}

  @Header('Cache-Control', 'no-store')
  @Public()
  @Route({
    description: 'Creates an account and completes the pending authorization.',
    method: 'POST',
    parameters: {
      body: signUpBody,
    },
    path: 'sign-up',
    responses: {
      201: nextActionResponseSchema,
    },
    summary: 'Create Account',
  })
  async signUp(
    @Body() body: SignUpBody,
    @Headers('accept-language') acceptLanguage: string | undefined,
  ): Promise<NextActionResponse> {
    await this.oauthService.readTransaction(body.transaction_id)

// turystack:if company
    const signedUp = await this.signUpOrchestrator.execute({
      ...body,
      locale: this.i18nService.resolve(acceptLanguage),
    })
    const { user } = signedUp
// turystack:else
    const user = await this.signUpOrchestrator.execute({
      ...body,
      locale: this.i18nService.resolve(acceptLanguage),
    })
// turystack:end

    return {
      next_action: await this.completeSignInOrchestrator.execute({
// turystack:if sign_in_password
// turystack:if company && sign_up_email_code || company && sign_up_phone_code
        method: signedUp.method,
// turystack:else
        method: 'password',
// turystack:end
// turystack:else
        method: 'code',
// turystack:end
// turystack:if company
        organization_id: signedUp.organization_id,
// turystack:end
// turystack:if sign_in_password
        password_changed_at: user.password_changed_at,
// turystack:end
        transaction_id: body.transaction_id,
        user_id: user.user_id,
      }),
    }
  }
}
