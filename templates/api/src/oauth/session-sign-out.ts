import { Inject, Injectable } from '@nestjs/common'

import {
  AccessTokenService,
  AccessUnauthorizedException,
} from '@turystack/nestjs-access'
import { systemReader } from '@turystack/nestjs-context'
import {
  type CookieReadable,
  type CookieWritable,
  OAuthSessionService,
  readCookie,
  sessionCookieNames,
} from '@turystack/nestjs-oauth'

import {
  RevokeSessionsUseCase,
  sessionClientSchema,
  sessionSchema,
} from '__SCOPE__/iam'

/**
 * Signing out of one audience, for its session controller. The library revokes
 * the refresh token and expires the cookies; a refresh token that is missing,
 * expired or already replaced ends no session, so the one the access token
 * names is ended too. Signing out never fails: no token, nothing to end.
 */
@Injectable()
export class SessionSignOut {
  constructor(
    @Inject(OAuthSessionService)
    private readonly oauthSessionService: OAuthSessionService,
    @Inject(AccessTokenService)
    private readonly accessTokenService: AccessTokenService,
    @Inject(RevokeSessionsUseCase)
    private readonly revokeSessionsUseCase: RevokeSessionsUseCase,
  ) {}

  async execute(
    request: CookieReadable,
    response: CookieWritable,
    clients: readonly string[],
  ): Promise<void> {
    await this.oauthSessionService.signOut(request, response, clients)

    for (const client of clients) {
      const sessionId = await this.sessionOf(request, client)

      if (sessionId !== undefined) {
        await this.revokeSessionsUseCase.execute({
          access_token_session_id: sessionId,
          client: sessionClientSchema.parse(client),
        }, {
          reader: systemReader(),
        })
      }
    }
  }

  // The route is public, so no guard read the token: an expired or a forged one names no session.
  private async sessionOf(request: CookieReadable, client: string) {
    const { access } = sessionCookieNames(
      {
        perClient: true,
      },
      client,
    )
    const bearer = /^Bearer (?<token>\S+)$/iu.exec(
      String(request.headers?.authorization ?? ''),
    )?.groups?.token
    const token = bearer ?? readCookie(request, access)

    if (token === undefined) {
      return undefined
    }

    try {
      const claims = await this.accessTokenService.verifyAccessToken(token)

      return sessionSchema.shape.session_id.safeParse(claims.session_id).data
    } catch (error) {
      if (error instanceof AccessUnauthorizedException) {
        return undefined
      }

      throw error
    }
  }
}
