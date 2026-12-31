// turystack:if sign_up_code || sign_in_social && open_sign_up
import { Body, Header, Headers, Inject } from '@nestjs/common'
// turystack:else
import { Body, Header, Inject } from '@nestjs/common'
// turystack:end

import { Public } from '@turystack/nestjs-access'
// turystack:if sign_up_code || sign_in_social && open_sign_up
import { I18nService } from '@turystack/nestjs-i18n'
// turystack:end
import { OAuthService } from '@turystack/nestjs-oauth'
// turystack:if !company || !open_sign_up || !sign_in_social || sign_in_password || sign_in_code
import { nextActionResponseSchema } from '@turystack/nestjs-oauth/contract'
// turystack:end
import { Controller, Route } from '@turystack/nestjs-server'
// turystack:if sign_in_social
import { SocialAuthService } from '@turystack/nestjs-social-auth'
// turystack:end
// turystack:if sign_in_password
import { ContextService, readerFromContext } from '@turystack/nestjs-context'
// turystack:end

import {
  CompleteSignInOrchestrator,
// turystack:if code_request
  SendCodeOrchestrator,
// turystack:end
// turystack:if sign_in_code
  SignInWithCodeOrchestrator,
// turystack:end
// turystack:if sign_in_password
  VerifyUserPasswordUseCase,
// turystack:end
// turystack:if sign_in_social
  SignInWithProviderOrchestrator,
// turystack:end
} from '__SCOPE__/iam'

// turystack:if !company || !open_sign_up || !sign_in_social || sign_in_password || sign_in_code
import type { NextActionResponse } from './session.controller.contract.js'
// turystack:end
// turystack:if company && open_sign_up && sign_in_social
import { type SignUpResponse, signUpResponse } from './session.controller.contract.js'
// turystack:end
// turystack:if sign_in_code
import { type CodeBody, codeBody } from './session.controller.contract.js'
// turystack:end
// turystack:if code_request
import { type RequestCodeBody, type RequestCodeResponse, requestCodeBody, requestCodeResponse } from './session.controller.contract.js'
// turystack:end
// turystack:if sign_in_password
import { type SignInBody, signInBody } from './session.controller.contract.js'
// turystack:end
// turystack:if sign_in_social
import { type SocialBody, socialBody } from './session.controller.contract.js'
// turystack:end

@Controller({
  prefix: 'auth',
  tag: 'Session',
})
export class SessionController {
  constructor(
// turystack:if sign_in_password
    @Inject(ContextService)
    private readonly contextService: ContextService,
// turystack:end
    @Inject(OAuthService)
    private readonly oauthService: OAuthService,
// turystack:if sign_in_password
    @Inject(VerifyUserPasswordUseCase)
    private readonly verifyUserPasswordUseCase: VerifyUserPasswordUseCase,
// turystack:end
// turystack:if sign_in_social
    @Inject(SignInWithProviderOrchestrator)
    private readonly signInWithProviderOrchestrator: SignInWithProviderOrchestrator,
// turystack:end
// turystack:if code_request
    @Inject(SendCodeOrchestrator)
    private readonly sendCodeOrchestrator: SendCodeOrchestrator,
// turystack:end
// turystack:if sign_in_code
    @Inject(SignInWithCodeOrchestrator)
    private readonly signInWithCodeOrchestrator: SignInWithCodeOrchestrator,
// turystack:end
// turystack:if sign_in_social
    @Inject(SocialAuthService)
    private readonly socialAuthService: SocialAuthService,
// turystack:end
// turystack:if sign_up_code || sign_in_social && open_sign_up
    @Inject(I18nService)
    private readonly i18nService: I18nService,
// turystack:end
    @Inject(CompleteSignInOrchestrator)
    private readonly completeSignInOrchestrator: CompleteSignInOrchestrator,
  ) {}

// turystack:if sign_in_password
  @Header('Cache-Control', 'no-store')
  @Public()
  @Route({
    description:
// turystack:if phone_proof
      'Signs in with a proved contact and a password, and completes the pending authorization.',
// turystack:else
      'Signs in with an email and a password, and completes the pending authorization.',
// turystack:end
    method: 'POST',
    parameters: {
      body: signInBody,
    },
    path: 'sign-in',
    responses: {
      200: nextActionResponseSchema,
    },
    summary: 'Sign In With Password',
  })
  async signIn(@Body() body: SignInBody): Promise<NextActionResponse> {
    await this.oauthService.readTransaction(body.transaction_id)

    const user = await this.verifyUserPasswordUseCase.execute(body, {
      reader: readerFromContext(this.contextService.get(), 'public'),
    })

    return {
      next_action: await this.completeSignInOrchestrator.execute({
        method: 'password',
        password_changed_at: user.password_changed_at,
        transaction_id: body.transaction_id,
        user_id: user.user_id,
      }),
    }
  }

// turystack:end
// turystack:if code_request
  @Public()
  @Route({
    description:
// turystack:if phone_proof
      'Sends a one-time code to the contact, if it belongs to an account.',
// turystack:else
      'Sends a one-time code to the address, if it belongs to an account.',
// turystack:end
    method: 'POST',
    parameters: {
      body: requestCodeBody,
    },
    path: 'code',
    responses: {
      200: requestCodeResponse,
    },
    summary: 'Send Code',
  })
// turystack:if sign_up_code
  async code(
    @Body() body: RequestCodeBody,
    @Headers('accept-language') acceptLanguage: string | undefined,
  ): Promise<RequestCodeResponse> {
    await this.oauthService.readTransaction(body.transaction_id)

    return this.sendCodeOrchestrator.execute({
      ...body,
      locale: this.i18nService.resolve(acceptLanguage),
    })
  }
// turystack:else
  async code(@Body() body: RequestCodeBody): Promise<RequestCodeResponse> {
    return this.sendCodeOrchestrator.execute(body)
  }
// turystack:end

// turystack:end
// turystack:if sign_in_code
  @Header('Cache-Control', 'no-store')
  @Public()
  @Route({
    description:
      'Signs in with a one-time code, and completes the pending authorization.',
    method: 'POST',
    parameters: {
      body: codeBody,
    },
    path: 'sign-in-with-code',
    responses: {
      200: nextActionResponseSchema,
    },
    summary: 'Sign In With Code',
  })
  async signInWithCodeRoute(@Body() body: CodeBody): Promise<NextActionResponse> {
    await this.oauthService.readTransaction(body.transaction_id)

    const user = await this.signInWithCodeOrchestrator.execute(body)

    return {
      next_action: await this.completeSignInOrchestrator.execute({
        method: 'code',
// turystack:if sign_in_password
        password_changed_at: user.password_changed_at,
// turystack:end
        transaction_id: body.transaction_id,
        user_id: user.user_id,
      }),
    }
  }

// turystack:end
// turystack:if sign_in_social
  @Header('Cache-Control', 'no-store')
  @Public()
  @Route({
    description:
      "Verifies a provider's ID token and completes the pending authorization.",
    method: 'POST',
    parameters: {
      body: socialBody,
    },
    path: 'social',
    responses: {
// turystack:if company && open_sign_up
      200: signUpResponse,
// turystack:else
      200: nextActionResponseSchema,
// turystack:end
    },
    summary: 'Sign In With Social Provider',
  })
// turystack:if open_sign_up
  async social(
    @Body() body: SocialBody,
    @Headers('accept-language') acceptLanguage: string | undefined,
// turystack:if company
  ): Promise<SignUpResponse> {
// turystack:else
  ): Promise<NextActionResponse> {
// turystack:end
// turystack:else
  async social(@Body() body: SocialBody): Promise<NextActionResponse> {
// turystack:end
    await this.oauthService.readTransaction(body.transaction_id)

    const profile = await this.socialAuthService.resolveIdentity(
      body.provider,
      body.id_token,
    )
// turystack:if open_sign_up
// turystack:if company
    const signedIn = await this.signInWithProviderOrchestrator.execute({
// turystack:else
    const user = await this.signInWithProviderOrchestrator.execute({
// turystack:end
      ...profile,
      locale: this.i18nService.resolve(acceptLanguage),
// turystack:if phone_required
      phone: body.phone,
// turystack:end
// turystack:if sign_up_phone_code
      phone_code: body.phone_code,
// turystack:end
// turystack:if company
      sign_up: body.sign_up,
// turystack:end
      time_zone: body.time_zone,
      transaction_id: body.transaction_id,
    })
// turystack:if company
    const { user } = signedIn
// turystack:end
// turystack:else
    const user = await this.signInWithProviderOrchestrator.execute(profile)
// turystack:end

    return {
// turystack:if company && open_sign_up
      account_existed: signedIn.account_existed,
// turystack:end
      next_action: await this.completeSignInOrchestrator.execute({
        method: 'social',
// turystack:if company && open_sign_up
        organization_id: signedIn.organization_id,
// turystack:end
// turystack:if sign_in_password
        password_changed_at: user.password_changed_at,
// turystack:end
        transaction_id: body.transaction_id,
        user_id: user.user_id,
      }),
    }
  }
// turystack:end
}
