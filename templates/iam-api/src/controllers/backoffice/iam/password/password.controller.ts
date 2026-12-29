// turystack:file-if sign_in_password
import { Body, Inject } from '@nestjs/common'

import {
  ACL,
  AuthenticatedProfile,
} from '@turystack/nestjs-access'
import { Controller, Route } from '@turystack/nestjs-server'
import { ContextService, readerFromContext } from '@turystack/nestjs-context'

import {
  ChangePasswordOrchestrator,
  PERMISSION,
  type RequestProfile,
} from '__SCOPE__/iam'
import { type ChangePasswordBody, changePasswordBody } from './password.controller.contract.js'

@Controller({
  prefix: 'backoffice',
  tag: 'User',
})
export class PasswordBackofficeController {
  constructor(
    @Inject(ContextService)
    private readonly contextService: ContextService,
    @Inject(ChangePasswordOrchestrator)
    private readonly changePasswordOrchestrator: ChangePasswordOrchestrator,
  ) {}

  @ACL(PERMISSION.backoffice.profile.change_password)
  @Route({
    description: 'Sets a new password and signs out the other sessions.',
    method: 'POST',
    parameters: {
      body: changePasswordBody,
    },
    path: 'profile::change-password',
    responses: {
      204: {
        description: 'Password changed.',
      },
    },
    summary: 'Change Password',
  })
  async change(
    @AuthenticatedProfile() profile: RequestProfile,
    @Body() body: ChangePasswordBody,
  ): Promise<void> {
    await this.changePasswordOrchestrator.execute({
      current_password: body.current_password,
      password: body.password,
      session_id: profile.session_id,
      user_id: profile.user_id,
    }, {
      reader: readerFromContext(this.contextService.get(), 'person'),
    })
  }
}
