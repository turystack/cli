import type { z } from 'zod'

import type { NextActionResponse } from '@turystack/nestjs-oauth/contract'
import type { Pagination } from '@turystack/query-dsl'

import type {
  sessionClientSchema,
  sessionMethodSchema,
  sessionRevokeReasonSchema,
  sessionSchema,
  sessionStatusSchema,
} from '@/entities/session/session.schema.js'

export type SessionClient = z.infer<typeof sessionClientSchema>

export type SessionMethod = z.infer<typeof sessionMethodSchema>

export type SessionRevokeReason = z.infer<typeof sessionRevokeReasonSchema>

export type SessionStatus = z.infer<typeof sessionStatusSchema>

export type RefreshTokenHash = z.infer<typeof sessionSchema>['refresh_token_hash']

export type SessionRotation = 'refuse' | 'replay' | 'reuse' | 'rotate'

export type SignInNextAction = NextActionResponse['next_action']

export type SessionListQuery = {
  pagination: Pagination
}
