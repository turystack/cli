import { Body, Header, Headers, Inject } from '@nestjs/common'

import { Public } from '@turystack/nestjs-access'
import { I18nService } from '@turystack/nestjs-i18n'
import { OAuthService } from '@turystack/nestjs-oauth'
import { nextActionResponseSchema } from '@turystack/nestjs-oauth/contract'
// turystack:if sign_in_social
import { SocialAuthService } from '@turystack/nestjs-social-auth'
// turystack:end
import {
  Controller,
  createRequestSchema,
  Request,
  type RequestInput,
  Route,
} from '@turystack/nestjs-server'

import { AcceptInvitationOrchestrator, CompleteAuthorizationUseCase, GetInvitationOrchestrator } from '__SCOPE__/iam'
// turystack:if invite_link
import { SendInvitationCodeOrchestrator, VerifyInvitationOrchestrator } from '__SCOPE__/iam'
// turystack:end

import { type AcceptInvitationBody, type InvitationPreviewResponse, acceptInvitationBody, invitationPreviewResponse, invitationTokenHeaders } from './invitation.controller.contract.js'
// turystack:if invite_link
import { type SendInvitationCodeBody, type SendInvitationCodeResponse, type VerifyInvitationBody, type VerifyInvitationResponse, sendInvitationCodeBody, sendInvitationCodeResponse, verifyInvitationBody, verifyInvitationResponse } from './invitation.controller.contract.js'
// turystack:end
import type { NextActionResponse } from '@/controllers/auth/iam/session/session.controller.contract.js'

const readInvitationRequest = createRequestSchema({
  headers: invitationTokenHeaders,
})

@Controller({
  prefix: 'auth',
  tag: 'Invitation',
})
export class InvitationController {
  constructor(
    @Inject(OAuthService)
    private readonly oauthService: OAuthService,
    @Inject(GetInvitationOrchestrator)
    private readonly getInvitationOrchestrator: GetInvitationOrchestrator,
    @Inject(AcceptInvitationOrchestrator)
    private readonly acceptInvitationOrchestrator: AcceptInvitationOrchestrator,
// turystack:if invite_link
    @Inject(SendInvitationCodeOrchestrator)
    private readonly sendInvitationCodeOrchestrator: SendInvitationCodeOrchestrator,
    @Inject(VerifyInvitationOrchestrator)
    private readonly verifyInvitationOrchestrator: VerifyInvitationOrchestrator,
// turystack:end
    @Inject(CompleteAuthorizationUseCase)
    private readonly completeAuthorizationUseCase: CompleteAuthorizationUseCase,
    @Inject(I18nService)
    private readonly i18nService: I18nService,
// turystack:if sign_in_social
    @Inject(SocialAuthService)
    private readonly socialAuthService: SocialAuthService,
// turystack:end
  ) {}

  @Public()
  @Route({
    description: 'The invitation the link opens, read before signing in.',
    method: 'GET',
    parameters: {
      headers: invitationTokenHeaders,
    },
    path: 'invitations',
    responses: {
      200: invitationPreviewResponse,
    },
    summary: 'Get Invitation',
  })
  async read(
    @Request(readInvitationRequest)
    request: RequestInput<typeof readInvitationRequest>,
  ): Promise<InvitationPreviewResponse> {
    return this.getInvitationOrchestrator.execute({
      token: request.headers['invitation-token'],
    })
  }

  @Header('Cache-Control', 'no-store')
  @Public()
  @Route({
    description: 'Accepts an invitation and completes the pending authorization.',
    method: 'POST',
    parameters: {
      body: acceptInvitationBody,
    },
    path: 'invitation::accept',
    responses: {
      200: nextActionResponseSchema,
    },
    summary: 'Accept Invitation',
  })
  async accept(
    @Body() body: AcceptInvitationBody,
    @Headers('accept-language') acceptLanguage: string | undefined,
  ): Promise<NextActionResponse> {
    await this.oauthService.readTransaction(body.transaction_id)

// turystack:if account_form && sign_in_social
    const profile =
      body.provider !== undefined && body.id_token !== undefined
        ? await this.socialAuthService.resolveIdentity(
            body.provider,
            body.id_token,
          )
        : undefined
// turystack:end
// turystack:if !account_form
    const profile = await this.socialAuthService.resolveIdentity(
      body.provider,
      body.id_token,
    )
// turystack:end
    const joined = await this.acceptInvitationOrchestrator.execute({
      ...body,
      locale: this.i18nService.resolve(acceptLanguage),
// turystack:if sign_in_social
      social_identity: profile,
// turystack:end
    })

    return {
      next_action: await this.completeAuthorizationUseCase.execute({
        context: {
          method: joined.method,
          organization_id: joined.organization_id,
// turystack:if sign_in_password
          password_changed_at:
            joined.password_changed_at?.toISOString() ?? null,
// turystack:end
// turystack:if workspaces
          workspace_id: joined.workspace_id,
// turystack:end
        },
        transaction_id: body.transaction_id,
        user_id: joined.user_id,
      }),
    }
  }
// turystack:if invite_link

  @Header('Cache-Control', 'no-store')
  @Public()
  @Route({
    description: 'Sends a one-time code to the invited contact.',
    method: 'POST',
    parameters: {
      body: sendInvitationCodeBody,
    },
    path: 'invitation::send-code',
    responses: {
      200: sendInvitationCodeResponse,
    },
    summary: 'Send Invitation Code',
  })
  async sendCode(
    @Body() body: SendInvitationCodeBody,
    @Headers('accept-language') acceptLanguage: string | undefined,
  ): Promise<SendInvitationCodeResponse> {
    return this.sendInvitationCodeOrchestrator.execute({
      locale: this.i18nService.resolve(acceptLanguage),
      token: body.token,
    })
  }

  @Header('Cache-Control', 'no-store')
  @Public()
  @Route({
    description: 'Proves the invited contact with the code sent to it.',
    method: 'POST',
    parameters: {
      body: verifyInvitationBody,
    },
    path: 'invitation::verify',
    responses: {
      200: verifyInvitationResponse,
    },
    summary: 'Verify Invitation',
  })
  async verify(
    @Body() body: VerifyInvitationBody,
  ): Promise<VerifyInvitationResponse> {
    return this.verifyInvitationOrchestrator.execute(body)
  }
// turystack:end
}
