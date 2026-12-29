import {
  OAuthInvalidGrantException,
  OAuthInvalidRequestException,
} from '@turystack/nestjs-oauth'
import {
  sessionRefreshRequestSchema,
  sessionTokensResponseSchema,
  transactionRequestSchema,
  transactionResponseSchema,
} from '@turystack/nestjs-oauth/contract'
import { defineRoute } from '@turystack/nestjs-server/contract'

/**
 * How a native app signs in and renews its session. The library serves both
 * routes in every project; declared here, the contract is the whole API.
 */
export const oauthAuthRoutes = [
  defineRoute({
    audience: 'auth',
    body: transactionRequestSchema,
    description: 'Starts the sign-in a native app completes on its own screens.',
    exceptions: [
      OAuthInvalidRequestException,
    ],
    method: 'POST',
    mocks: {
      default: {
        expires_at: Date.parse('2026-09-07T09:51:33.000Z'),
        transaction_id: 'o8mCAJOW_dgXQdQCsaOQuGqAbrCSiQ93yQiLpBR824k',
      },
      error: OAuthInvalidRequestException,
    },
    operationId: 'createTransaction',
    path: 'transactions',
    response: transactionResponseSchema,
    status: 201,
    summary: 'Start Native Sign-In',
    tag: 'OAuth',
  }),
  defineRoute({
    audience: 'auth',
    body: sessionRefreshRequestSchema,
    description: 'Rotates the refresh token of a native app into a new session.',
    exceptions: [
      OAuthInvalidGrantException,
    ],
    impact: 'none',
    method: 'POST',
    mocks: {
      default: {
        access_token: 'eyJhbGciOiJIUzI1NiJ9.eyJ1c2VyX2lkIjoidXNyXzEifQ.c2ln',
        expires_at: Date.parse('2026-09-07T09:56:33.000Z'),
        refresh_token: 'Qm9vC4dW1pXhT0yJ7rNsZfKeLuAgIbVo2tPqMxEwR3k',
      },
      error: OAuthInvalidGrantException,
    },
    operationId: 'refreshSession',
    path: 'session:refresh',
    response: sessionTokensResponseSchema,
    status: 200,
    summary: 'Refresh Native Session',
    tag: 'OAuth',
  }),
]
