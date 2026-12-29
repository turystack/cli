import type { z } from 'zod'

import { Session } from '@/entities/session/session.entity.js'
import type { sessionSchema } from '@/entities/session/session.schema.js'

export function mockSession(
  overrides: Partial<z.infer<typeof sessionSchema>> = {},
): Session {
  return new Session({
    client: 'customer',
    created_at: new Date('2026-09-07T09:41:33.000Z'),
    device: 'Chrome on macOS',
    expires_at: new Date('2100-01-01T00:00:00.000Z'),
    ip_address: '189.40.12.77',
    last_used_at: new Date('2026-09-07T09:41:33.000Z'),
    location: null,
    method: '__SESSION_METHOD__',
    previous_refresh_token_hash: null,
    refresh_token_hash: 'current-hash',
    revoke_reason: null,
    revoked_at: null,
    session_id: 'ses_00UTbTz3Q02vbMIZo4Vbukdc',
    status: 'active',
    user_agent: null,
    user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
    updated_at: new Date('2026-09-07T09:41:33.000Z'),
    ...overrides,
  })
}
