import { z } from 'zod'

import { PrefixedIdSchema } from '@turystack/fields'

import {
  SESSION_CLIENTS,
  SESSION_METHODS,
  SESSION_REVOKE_REASONS,
  SESSION_STATUSES,
} from '__SCOPE__/database'

import { organizationSchema } from '@/entities/organization/organization.schema.js'
import { userSchema } from '@/entities/user/user.schema.js'
// turystack:if workspaces
import { workspaceSchema } from '@/entities/workspace/workspace.schema.js'
// turystack:end

export const sessionClientSchema = z.enum(SESSION_CLIENTS).meta({
  description: 'OAuth client signed in to',
  example: 'console',
  id: 'SessionClient',
})

export const sessionMethodSchema = z.enum(SESSION_METHODS).meta({
  description: 'How the person proved themselves',
  example: '__SESSION_METHOD__',
  id: 'SessionMethod',
})

export const sessionStatusSchema = z.enum(SESSION_STATUSES).meta({
  description: 'Session status',
  example: 'active',
  id: 'SessionStatus',
})

export const sessionRevokeReasonSchema = z.enum(SESSION_REVOKE_REASONS).meta({
  description: 'Why the session was revoked',
  example: 'sign_out',
  id: 'SessionRevokeReason',
})

export const sessionSchema = z.object({
  session_id: PrefixedIdSchema('ses').meta({
    description: 'Session id',
    example: 'ses_00UTbTz3Q02vbMIZo4Vbukdc',
  }),
  user_id: userSchema.shape.user_id.meta({
    description: 'Owner',
    example: 'usr_00UTbTGAj02vptbQdLyYx7M8',
  }),
// turystack:if workspaces
  organization_id: organizationSchema.shape.organization_id.nullable().meta({
    description: 'Scope chosen at sign-in; null for none',
    example: 'org_00UTbS6uO030GzsnP45TGzmy',
  }),
  workspace_id: workspaceSchema.shape.workspace_id.nullable().meta({
    description: 'Workspace; null covers the organization',
    example: null,
  }),
// turystack:else
  organization_id: organizationSchema.shape.organization_id.nullable().meta({
    description: 'Scope chosen at sign-in; null for none',
    example: 'org_00UTbS6uO030GzsnP45TGzmy',
  }),
// turystack:end
  client: sessionClientSchema,
  method: sessionMethodSchema,
  refresh_token_hash: z.string().meta({
    description: 'SHA-256 hex of the refresh token',
    example: '4b8e2f1a7c3d5e9f0a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f8d5b',
  }),
  previous_refresh_token_hash: z.string().nullable().meta({
    description: 'Token the last rotation replaced',
    example: null,
  }),
  user_agent: z.string().nullable().meta({
    description: 'User agent sent at sign-in',
    example: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
  }),
  device: z.string().nullable().meta({
    description: 'Browser and OS family',
    example: 'Chrome on macOS',
  }),
  ip_address: z.string().nullable().meta({
    description: 'Sign-in origin',
    example: '189.40.12.77',
  }),
  location: z.string().nullable().meta({
    description: 'City and country of the origin',
    example: 'São Paulo, Brasil',
  }),
  revoke_reason: sessionRevokeReasonSchema.nullable().meta({
    description: 'Why it was revoked; null while not',
    example: null,
  }),
  status: sessionStatusSchema,
  expires_at: z.date().meta({
    description: 'Refresh deadline',
    example: '2026-09-14T09:41:33.000Z',
  }),
  last_used_at: z.date().meta({
    description: 'Last refresh',
    example: '2026-09-07T09:41:33.000Z',
  }),
  revoked_at: z.date().nullable().meta({
    description: 'Revocation; null unless revoked',
    example: null,
  }),
  created_at: z.date().meta({
    description: 'The sign-in',
    example: '2026-09-07T09:41:33.000Z',
  }),
  updated_at: z.date().meta({
    description: 'Last write instant; the row version event identifiers are built from',
    example: '2026-09-07T09:41:33.000Z',
  }),
})

// The access guard parses these out of the profile once per request.
export const sessionProfileIdsSchema = sessionSchema
  .pick({
    session_id: true,
    user_id: true,
    organization_id: true,
// turystack:if workspaces
    workspace_id: true,
// turystack:end
  })
  .partial({
    session_id: true,
// turystack:if workspaces
    workspace_id: true,
// turystack:end
  })

export const sessionEventDataSchema = sessionSchema.pick({
  session_id: true,
  user_id: true,
  organization_id: true,
// turystack:if workspaces
  workspace_id: true,
// turystack:end
  client: true,
  method: true,
  device: true,
  location: true,
  revoke_reason: true,
  status: true,
  expires_at: true,
  last_used_at: true,
  revoked_at: true,
  created_at: true,
})
// turystack:if notice

export const sessionNewSignInNotificationSchema = sessionSchema.pick({
  session_id: true,
  client: true,
  device: true,
})
// turystack:end
