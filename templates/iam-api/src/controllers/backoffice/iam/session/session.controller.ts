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
  ListSessionsUseCase,
  PERMISSION,
  type RequestProfile,
  RevokeSessionsUseCase,
} from '__SCOPE__/iam'
import { SessionSignOut } from '@/oauth/session-sign-out.js'
import { type EmptyBody, type RevokedSessionsResponse, type SessionListResponse, emptyBody, revokedSessionsResponse, sessionListQuery, sessionListResponse, sessionPathParameters } from './session.controller.contract.js'

const listSessionsRequest = createRequestSchema({
  query: sessionListQuery,
})

const sessionRequest = createRequestSchema({
  pathParameters: sessionPathParameters,
})

@Controller({
  prefix: 'backoffice',
  tag: 'Session',
})
export class SessionBackofficeController {
  constructor(
    @Inject(ContextService)
    private readonly contextService: ContextService,
    @Inject(SessionSignOut)
    private readonly sessionSignOut: SessionSignOut,
    @Inject(ListSessionsUseCase)
    private readonly listSessionsUseCase: ListSessionsUseCase,
    @Inject(RevokeSessionsUseCase)
    private readonly revokeSessionsUseCase: RevokeSessionsUseCase,
  ) {}

  @ACL(PERMISSION.backoffice.session.read)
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
    await this.sessionSignOut.execute(request, response, AUDIENCE_ACCESS.backoffice.clients)
  }

  @ACL(PERMISSION.backoffice.session.revoke_others)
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

  @ACL(PERMISSION.backoffice.session.revoke)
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
