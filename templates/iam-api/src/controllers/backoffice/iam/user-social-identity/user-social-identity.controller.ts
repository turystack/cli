// turystack:file-if sign_in_social
import { Inject } from '@nestjs/common'

import {
  ACL,
  AuthenticatedProfile,
} from '@turystack/nestjs-access'
import {
  Controller,
  createRequestSchema,
  Request,
  type RequestInput,
  Route,
} from '@turystack/nestjs-server'
import { ContextService, readerFromContext } from '@turystack/nestjs-context'

import {
  DeleteUserSocialIdentityOrchestrator,
  GetUserProfileUseCase,
  PERMISSION,
  type RequestProfile,
} from '__SCOPE__/iam'
import { type ProfileResponse, profileResponse } from '@/controllers/backoffice/iam/profile/profile.controller.contract.js'
import { userSocialIdentityPathParameters } from './user-social-identity.controller.contract.js'

const userSocialIdentityRequest = createRequestSchema({
  pathParameters: userSocialIdentityPathParameters,
})

@Controller({
  prefix: 'backoffice',
  tag: 'UserSocialIdentity',
})
export class UserSocialIdentityBackofficeController {
  constructor(
    @Inject(ContextService)
    private readonly contextService: ContextService,
    @Inject(DeleteUserSocialIdentityOrchestrator)
    private readonly deleteUserSocialIdentityOrchestrator: DeleteUserSocialIdentityOrchestrator,
    @Inject(GetUserProfileUseCase)
    private readonly getUserProfileUseCase: GetUserProfileUseCase,
  ) {}

  @ACL(PERMISSION.backoffice.profile.unlink_social_identity)
  @Route({
    description: 'Unlinks a provider from the own account.',
    method: 'DELETE',
    parameters: {
      pathParameters: userSocialIdentityPathParameters,
    },
    path: 'user-social-identities/:user_social_identity_id',
    responses: {
      200: profileResponse,
    },
    summary: 'Unlink Social Identity',
  })
  async remove(
    @AuthenticatedProfile() profile: RequestProfile,
    @Request(userSocialIdentityRequest)
    request: RequestInput<typeof userSocialIdentityRequest>,
  ): Promise<ProfileResponse> {
    await this.deleteUserSocialIdentityOrchestrator.execute({
      user_id: profile.user_id,
      user_social_identity_id: request.pathParameters.user_social_identity_id,
    }, {
      reader: readerFromContext(this.contextService.get(), 'person'),
    })

    return this.getUserProfileUseCase.execute({
      organization_id: profile.organization_id,
// turystack:if workspaces
      session_id: profile.session_id,
// turystack:end
      user_id: profile.user_id,
    }, {
      reader: readerFromContext(this.contextService.get(), 'person'),
    })
  }
}
