// turystack:file-if sign_in_password
import { Body, Header, Inject } from '@nestjs/common'

import { Public } from '@turystack/nestjs-access'
import { OAuthService } from '@turystack/nestjs-oauth'
import { nextActionResponseSchema } from '@turystack/nestjs-oauth/contract'
import { Controller, Route } from '@turystack/nestjs-server'

import { CompleteSignInOrchestrator, ResetPasswordOrchestrator } from '__SCOPE__/iam'

import type { NextActionResponse } from '@/controllers/auth/iam/session/session.controller.contract.js'
import { type ResetPasswordBody, resetPasswordBody } from './password.controller.contract.js'

@Controller({
  prefix: 'auth',
  tag: 'User',
})
export class PasswordController {
  constructor(
    @Inject(OAuthService)
    private readonly oauthService: OAuthService,
    @Inject(ResetPasswordOrchestrator)
    private readonly resetPasswordOrchestrator: ResetPasswordOrchestrator,
    @Inject(CompleteSignInOrchestrator)
    private readonly completeSignInOrchestrator: CompleteSignInOrchestrator,
  ) {}

  @Header('Cache-Control', 'no-store')
  @Public()
  @Route({
    description: 'Sets a new password with a reset code and completes the pending authorization.',
    method: 'POST',
    parameters: {
      body: resetPasswordBody,
    },
    path: 'password-reset',
    responses: {
      200: nextActionResponseSchema,
    },
    summary: 'Reset Password',
  })
  async reset(@Body() body: ResetPasswordBody): Promise<NextActionResponse> {
    await this.oauthService.readTransaction(body.transaction_id)

    const passwordReset = await this.resetPasswordOrchestrator.execute({
      code: body.code,
// turystack:if !phone_proof
      email: body.email,
// turystack:end
// turystack:if phone_proof
      identifier: body.identifier,
// turystack:end
      password: body.password,
    })

    return {
      next_action: await this.completeSignInOrchestrator.execute({
        method: 'code',
        password_changed_at: passwordReset.password_changed_at,
        transaction_id: body.transaction_id,
        user_id: passwordReset.user_id,
      }),
    }
  }
}
