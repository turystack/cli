// turystack:file-if company
import { Body, Header, Inject } from '@nestjs/common'

import { Public } from '@turystack/nestjs-access'
import { OAuthService } from '@turystack/nestjs-oauth'
import { nextActionResponseSchema } from '@turystack/nestjs-oauth/contract'
import {
  Controller,
  createRequestSchema,
  Request,
  type RequestInput,
  Route,
} from '@turystack/nestjs-server'

import { ChooseOrganizationOrchestrator, ListOrganizationsUseCase, userSchema } from '__SCOPE__/iam'
import { getClient } from '__SCOPE__/oauth-clients'
import { type ChooseOrganizationBody, type OrganizationChoiceListResponse, chooseOrganizationBody, organizationChoiceListResponse, organizationChoiceQuery } from './organization.controller.contract.js'
import type { NextActionResponse } from '@/controllers/auth/iam/session/session.controller.contract.js'

const listChoicesRequest = createRequestSchema({
  query: organizationChoiceQuery,
})

@Controller({
  prefix: 'auth',
  tag: 'Organization',
})
export class OrganizationController {
  constructor(
    @Inject(OAuthService)
    private readonly oauthService: OAuthService,
    @Inject(ListOrganizationsUseCase)
    private readonly listOrganizationsUseCase: ListOrganizationsUseCase,
    @Inject(ChooseOrganizationOrchestrator)
    private readonly chooseOrganizationOrchestrator: ChooseOrganizationOrchestrator,
  ) {}

  @Public()
  @Route({
    description: 'The organizations a person who just signed in may choose.',
    method: 'GET',
    parameters: {
      query: organizationChoiceQuery,
    },
    path: 'organizations',
    responses: {
      200: organizationChoiceListResponse,
    },
    summary: 'List Organization Choices',
  })
  async list(
    @Request(listChoicesRequest)
    request: RequestInput<typeof listChoicesRequest>,
  ): Promise<OrganizationChoiceListResponse> {
    const identification = await this.oauthService.readIdentification(
      request.query.transaction_id,
    )
    const memberId = userSchema.shape.user_id.parse(identification.user_id)

    return this.listOrganizationsUseCase.execute({
      kind: getClient(identification.client_id)?.organizationKind ?? null,
      member_id: memberId,
      query: request.query,
    }, {
      reader: {
        kind: 'person',
        user_id: memberId,
      },
    })
  }

  @Header('Cache-Control', 'no-store')
  @Public()
  @Route({
    description: 'Chooses the organization to act for and completes the pending authorization.',
    method: 'POST',
    parameters: {
      body: chooseOrganizationBody,
    },
    path: 'organization',
    responses: {
      200: nextActionResponseSchema,
    },
    summary: 'Choose Organization',
  })
  async choose(
    @Body() body: ChooseOrganizationBody,
  ): Promise<NextActionResponse> {
    return {
      next_action: await this.chooseOrganizationOrchestrator.execute(body),
    }
  }
}
