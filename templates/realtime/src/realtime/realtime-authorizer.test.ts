import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { FindAccessProfileUseCase } from '__SCOPE__/iam'
import {
  type AccessProfile,
  AccessTokenService,
} from '@turystack/nestjs-access'
import {
  type RealtimeAuthorizerEvent,
  userRealtimeChannel,
} from '@turystack/nestjs-notifications/realtime'

import { handler } from '@/realtime/realtime-authorizer.js'

const SECRET = 'realtime-authorizer-test-secret-with-32-characters'
const USER_ID = 'usr_00UTbTGAj02vptbQdLyYx7M8'
const SESSION_ID = 'ses_00UTbTz3Q02vbMIZo4Vbukdc'

const LIVE_PROFILE: AccessProfile = {
  organization_id: null,
  permission_ids: [],
  session_id: SESSION_ID,
  user_id: USER_ID,
}

async function accessToken(secret = SECRET) {
  const issued = await new AccessTokenService({
    permissions: {},
    secret,
  }).issueAccessToken(USER_ID, {
    sessionId: SESSION_ID,
  })

  return issued.access_token
}

// The real module: only the read of the database is replaced.
function sessionAnswers(profile: AccessProfile | null) {
  return vi
    .spyOn(FindAccessProfileUseCase.prototype, 'resolveProfile')
    .mockResolvedValue(profile)
}

function connect(token: string | null): RealtimeAuthorizerEvent {
  return {
    authorizationToken: token,
    requestContext: {
      channel: null,
      channelNamespaceName: null,
      operation: 'EVENT_CONNECT',
    },
  }
}

function subscribe(token: string, channel: string): RealtimeAuthorizerEvent {
  return {
    authorizationToken: token,
    requestContext: {
      channel,
      channelNamespaceName: channel.split('/')[1],
      operation: 'EVENT_SUBSCRIBE',
    },
  }
}

// What the infra hands the function: the authorizer may ask for nothing else.
beforeEach(() => {
  vi.stubEnv('ACCESS_SECRET', SECRET)
  vi.stubEnv('DATABASE_URL', 'postgres://nobody:nothing@127.0.0.1:1/none')
  vi.stubEnv('NODE_ENV', 'test')
  vi.stubEnv('STAGE', 'local')
  vi.stubEnv('LOG_LEVEL', 'error')
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
})

describe('the realtime authorizer', () => {
  it('lets a live session connect, and hear its own channel', async () => {
    sessionAnswers(LIVE_PROFILE)

    const token = await accessToken()

    await expect(handler(connect(`Bearer ${token}`))).resolves.toMatchObject({
      handlerContext: {
        user_id: USER_ID,
      },
      isAuthorized: true,
    })
    await expect(
      handler(subscribe(token, userRealtimeChannel(USER_ID))),
    ).resolves.toMatchObject({
      isAuthorized: true,
    })
  })

  it('refuses the channel of another person', async () => {
    sessionAnswers(LIVE_PROFILE)

    await expect(
      handler(
        subscribe(
          await accessToken(),
          userRealtimeChannel('usr_00UTbSomeoneElse000000001'),
        ),
      ),
    ).resolves.toMatchObject({
      isAuthorized: false,
    })
  })

  it('refuses a session that was revoked, a token another secret signed and no token at all', async () => {
    sessionAnswers(null)

    for (const token of [
      await accessToken(),
      await accessToken('another-secret-that-is-at-least-32-characters'),
      null,
    ]) {
      await expect(handler(connect(token))).resolves.toMatchObject({
        isAuthorized: false,
      })
    }
  })

  it('refuses a publish: only the API and the workers publish', async () => {
    sessionAnswers(LIVE_PROFILE)

    await expect(
      handler({
        authorizationToken: await accessToken(),
        requestContext: {
          channel: userRealtimeChannel(USER_ID),
          channelNamespaceName: 'user',
          operation: 'EVENT_PUBLISH',
        },
      }),
    ).resolves.toMatchObject({
      isAuthorized: false,
    })
  })
})
