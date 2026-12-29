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
  DeleteUserOrchestrator,
  GetUserImpactOrchestrator,
  PERMISSION,
  type RequestProfile,
} from '__SCOPE__/iam'
import { type DeletedAccountResponse, type ProfileImpactResponse, deletedAccountResponse, profileImpactQuery, profileImpactResponse } from './account.controller.contract.js'

const profileImpactRequest = createRequestSchema({
  query: profileImpactQuery,
})

@Controller({
  prefix: 'backoffice',
  tag: 'Profile',
})
export class AccountBackofficeController {
  constructor(
    @Inject(ContextService)
    private readonly contextService: ContextService,
    @Inject(GetUserImpactOrchestrator)
    private readonly getUserImpactOrchestrator: GetUserImpactOrchestrator,
    @Inject(DeleteUserOrchestrator)
    private readonly deleteUserOrchestrator: DeleteUserOrchestrator,
  ) {}

  @ACL(PERMISSION.backoffice.profile.delete_account)
  @Route({
    description: 'Gets what deleting the own account reaches.',
    method: 'GET',
    parameters: {
      query: profileImpactQuery,
    },
    path: 'profile/impact',
    responses: {
      200: profileImpactResponse,
    },
    summary: 'Get Profile Impact',
  })
  async impact(
    @AuthenticatedProfile() profile: RequestProfile,
    @Request(profileImpactRequest)
    request: RequestInput<typeof profileImpactRequest>,
  ): Promise<ProfileImpactResponse> {
    return this.getUserImpactOrchestrator.execute({
      action: request.query.action,
      user_id: profile.user_id,
    }, {
      reader: readerFromContext(this.contextService.get(), 'person'),
    })
  }

  @ACL(PERMISSION.backoffice.profile.delete_account)
  @Route({
    description: 'Deletes the own account and ends every session.',
    method: 'POST',
    path: 'profile::delete-account',
    responses: {
      200: deletedAccountResponse,
    },
    summary: 'Delete Account',
  })
  async remove(
    @AuthenticatedProfile() profile: RequestProfile,
  ): Promise<DeletedAccountResponse> {
    const userDeleted = await this.deleteUserOrchestrator.execute({
      user_id: profile.user_id,
    }, {
      reader: readerFromContext(this.contextService.get(), 'person'),
    })

    return userDeleted.describe()
  }
}
