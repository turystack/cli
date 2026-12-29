import { Body, Inject, Req, Res } from '@nestjs/common'

import {
  ACL,
  AuthenticatedProfile,
  Public,
} from '@turystack/nestjs-access'
import type {
  CookieReadable,
  CookieWritable,
} from '@turystack/nestjs-oauth'
import {
  Controller,
  createRequestSchema,
  Request,
  type RequestInput,
  Route,
} from '@turystack/nestjs-server'
import { ContextService, readerFromContext } from '@turystack/nestjs-context'

import {
  AUDIENCE_ACCESS,
  GetUserProfileUseCase,
  iamExceptions,
  ListSessionsUseCase,
// turystack:if workspaces
  type OrganizationRequestProfile,
// turystack:end
  PERMISSION,
  type RequestProfile,
  RevokeSessionsUseCase,
  SwitchSessionOrchestrator,
// turystack:if workspaces
  SwitchWorkspaceOrchestrator,
// turystack:end
} from '__SCOPE__/iam'
import { SessionSignOut } from '@/oauth/session-sign-out.js'
import { type EmptyBody, type RevokedSessionsResponse, type SessionListResponse, type SwitchSessionBody, emptyBody, revokedSessionsResponse, sessionListQuery, sessionListResponse, sessionPathParameters, switchSessionBody } from './session.controller.contract.js'
// turystack:if workspaces
import { type SwitchWorkspaceBody, switchWorkspaceBody } from './session.controller.contract.js'
// turystack:end
import { type ProfileResponse, profileResponse } from '@/controllers/console/iam/profile/profile.controller.contract.js'

const listSessionsRequest = createRequestSchema({
  query: sessionListQuery,
})

const sessionRequest = createRequestSchema({
  pathParameters: sessionPathParameters,
})

@Controller({
  prefix: 'console',
  tag: 'Session',
})
export class SessionConsoleController {
  constructor(
    @Inject(ContextService)
    private readonly contextService: ContextService,
    @Inject(SessionSignOut)
    private readonly sessionSignOut: SessionSignOut,
    @Inject(ListSessionsUseCase)
    private readonly listSessionsUseCase: ListSessionsUseCase,
    @Inject(RevokeSessionsUseCase)
    private readonly revokeSessionsUseCase: RevokeSessionsUseCase,
    @Inject(SwitchSessionOrchestrator)
    private readonly switchSessionOrchestrator: SwitchSessionOrchestrator,
// turystack:if workspaces
    @Inject(SwitchWorkspaceOrchestrator)
    private readonly switchWorkspaceOrchestrator: SwitchWorkspaceOrchestrator,
// turystack:end
    @Inject(GetUserProfileUseCase)
    private readonly getUserProfileUseCase: GetUserProfileUseCase,
  ) {}

  @ACL(PERMISSION.console.session.read)
  @Route({
    description: 'Lists the active sessions, most recently used first.',
    method: 'GET',
    parameters: {
      query: sessionListQuery,
    },
    path: 'sessions',
    responses: {
      200: sessionListResponse,
    },
    summary: 'List Sessions',
  })
  async list(
    @AuthenticatedProfile() profile: RequestProfile,
    @Request(listSessionsRequest)
    request: RequestInput<typeof listSessionsRequest>,
  ): Promise<SessionListResponse> {
    return this.listSessionsUseCase.execute({
      query: request.query,
      session_id: profile.session_id,
      user_id: profile.user_id,
    }, {
      reader: readerFromContext(this.contextService.get(), 'person'),
    })
  }

  @Public()
  @Route({
    description: 'Revokes the refresh token and expires the session cookies.',
    method: 'POST',
    parameters: {
      body: emptyBody,
    },
    path: 'session::sign-out',
    responses: {
      204: {
        description: 'Signed out.',
      },
    },
    summary: 'Sign Out',
  })
  async signOut(
    @Body() _body: EmptyBody,
    @Req() request: CookieReadable,
    @Res({
      passthrough: true,
    })
    response: CookieWritable,
  ): Promise<void> {
    await this.sessionSignOut.execute(request, response, AUDIENCE_ACCESS.console.clients)
  }

  @ACL(PERMISSION.console.session.switch)
  @Route({
    description: 'Moves the session to another organization.',
    method: 'POST',
    parameters: {
      body: switchSessionBody,
    },
    path: 'session::switch',
    responses: {
      200: profileResponse,
    },
    summary: 'Switch Session',
  })
  async switch(
    @AuthenticatedProfile() profile: RequestProfile,
    @Body() body: SwitchSessionBody,
  ): Promise<ProfileResponse> {
    if (profile.session_id === undefined) {
      throw new iamExceptions.sessionNotFound()
    }

    const scope = await this.switchSessionOrchestrator.execute({
      organization_id: body.organization_id,
      organization_kind: 'customer',
      session_id: profile.session_id,
      user_id: profile.user_id,
    }, {
      reader: readerFromContext(this.contextService.get(), 'person'),
    })

    return this.getUserProfileUseCase.execute({
      organization_id: scope.organization_id,
// turystack:if workspaces
      session_id: profile.session_id,
// turystack:end
      user_id: profile.user_id,
    }, {
      reader: readerFromContext(this.contextService.get(), 'person'),
    })
  }

// turystack:if workspaces
  @ACL(PERMISSION.console.session.switch_workspace, { requireOrganization: true })
  @Route({
    description: 'Moves the session to a workspace or the whole organization.',
    method: 'POST',
    parameters: {
      body: switchWorkspaceBody,
    },
    path: 'session::switch-workspace',
    responses: {
      200: profileResponse,
    },
    summary: 'Switch Workspace',
  })
  async switchWorkspace(
    @AuthenticatedProfile() profile: OrganizationRequestProfile,
    @Body() body: SwitchWorkspaceBody,
  ): Promise<ProfileResponse> {
    if (profile.session_id === undefined) {
      throw new iamExceptions.sessionNotFound()
    }

    const scope = await this.switchWorkspaceOrchestrator.execute({
      organization_id: profile.organization_id,
      organization_kind: 'customer',
      session_id: profile.session_id,
      user_id: profile.user_id,
      workspace_id: body.workspace_id,
    }, {
      reader: readerFromContext(this.contextService.get(), 'person'),
    })

    return this.getUserProfileUseCase.execute({
      organization_id: scope.organization_id,
      session_id: profile.session_id,
      user_id: profile.user_id,
    }, {
      reader: readerFromContext(this.contextService.get(), 'person'),
    })
  }

// turystack:end
  @ACL(PERMISSION.console.session.revoke_others)
  @Route({
    description: 'Signs out every other session.',
    method: 'POST',
    parameters: {
      body: emptyBody,
    },
    path: 'sessions::revoke-others',
    responses: {
      200: revokedSessionsResponse,
    },
    summary: 'Revoke Other Sessions',
  })
  async revokeOthers(
    @AuthenticatedProfile() profile: RequestProfile,
    @Body() _body: EmptyBody,
  ): Promise<RevokedSessionsResponse> {
    return this.revokeSessionsUseCase.execute({
      keep_session_id: profile.session_id,
      reason: 'signed_out_elsewhere',
      user_id: profile.user_id,
    }, {
      reader: readerFromContext(this.contextService.get(), 'person'),
    })
  }

  @ACL(PERMISSION.console.session.revoke)
  @Route({
    description: 'Signs out one session.',
    method: 'DELETE',
    parameters: {
      pathParameters: sessionPathParameters,
    },
    path: 'sessions/:session_id',
    responses: {
      204: {
        description: 'Signed out.',
      },
    },
    summary: 'Revoke Session',
  })
  async revoke(
    @AuthenticatedProfile() profile: RequestProfile,
    @Request(sessionRequest) request: RequestInput<typeof sessionRequest>,
  ): Promise<void> {
    await this.revokeSessionsUseCase.execute({
      current_session_id: profile.session_id,
      session_id: request.pathParameters.session_id,
      user_id: profile.user_id,
    }, {
      reader: readerFromContext(this.contextService.get(), 'person'),
    })
  }
}
