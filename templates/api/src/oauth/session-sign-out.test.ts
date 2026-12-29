import { describe, expect, it, vi } from 'vitest'

import {
  type AccessTokenService,
  AccessUnauthorizedException,
} from '@turystack/nestjs-access'
import { systemReader } from '@turystack/nestjs-context'
import type { OAuthSessionService } from '@turystack/nestjs-oauth'

import type { RevokeSessionsUseCase } from '__SCOPE__/iam'

import { SessionSignOut } from '@/oauth/session-sign-out.js'

const SESSION_ID = 'ses_00UTbTz3Q02vbMIZo4Vbukdc'
// turystack:if company
const CLIENT = 'console'
// turystack:else
const CLIENT = 'customer'
// turystack:end
const CLIENTS = [
  CLIENT,
]

function sessionSignOut(verifyAccessToken = vi.fn().mockResolvedValue({
  session_id: SESSION_ID,
})) {
  const oauthSession = {
    signOut: vi.fn().mockResolvedValue(undefined),
  }
  const revokeSessions = {
    execute: vi.fn().mockResolvedValue({
      revoked: 1,
    }),
  }

  return {
    oauthSession,
    revokeSessions,
    signOut: new SessionSignOut(
      oauthSession as unknown as OAuthSessionService,
      {
        verifyAccessToken,
      } as unknown as AccessTokenService,
      revokeSessions as unknown as RevokeSessionsUseCase,
    ),
    verifyAccessToken,
  }
}

const response = {
  setHeader: vi.fn(),
}

describe('SessionSignOut', () => {
  it.each([
    [
      'cookie of the audience’s client',
      {
        cookie: `session_${CLIENT}=the-token; refresh_${CLIENT}=long-replaced`,
      },
    ],
    [
      'Authorization header',
      {
        authorization: 'Bearer the-token',
      },
    ],
  ])('ends the session the access token names, from the %s, after the refresh token’s', async (_source, headers) => {
    const { oauthSession, revokeSessions, signOut, verifyAccessToken } =
      sessionSignOut()
    const request = {
      headers,
    }

    await signOut.execute(request, response, CLIENTS)

    expect(oauthSession.signOut).toHaveBeenCalledWith(
      request,
      response,
      CLIENTS,
    )
    expect(verifyAccessToken).toHaveBeenCalledWith('the-token')
    expect(revokeSessions.execute).toHaveBeenCalledExactlyOnceWith(
      {
        access_token_session_id: SESSION_ID,
        client: CLIENT,
      },
      {
        reader: systemReader(),
      },
    )
  })

  it('ends nothing more with no access token, one of another client, or one that does not verify', async () => {
    const absent = sessionSignOut()
    const refused = sessionSignOut(
      vi.fn().mockRejectedValue(new AccessUnauthorizedException()),
    )

    await absent.signOut.execute({}, response, CLIENTS)
    await absent.signOut.execute(
      {
        headers: {
          cookie: 'session_backoffice=the-token',
        },
      },
      response,
      CLIENTS,
    )
    await refused.signOut.execute(
      {
        headers: {
          cookie: `session_${CLIENT}=expired`,
        },
      },
      response,
      CLIENTS,
    )

    expect(absent.revokeSessions.execute).not.toHaveBeenCalled()
    expect(refused.revokeSessions.execute).not.toHaveBeenCalled()
  })

  it('answers the failure that is not the token’s', async () => {
    const failure = new Error('the secret is unreadable')
    const { signOut } = sessionSignOut(vi.fn().mockRejectedValue(failure))

    await expect(
      signOut.execute(
        {
          headers: {
            cookie: `session_${CLIENT}=the-token`,
          },
        },
        response,
        CLIENTS,
      ),
    ).rejects.toBe(failure)
  })
})
