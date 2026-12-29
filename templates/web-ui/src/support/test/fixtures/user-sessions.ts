import type { DataOutcome } from '@turystack/react-hooks'
import { vi } from 'vitest'

import type { UserSessionsRead } from '@/features/account/components/user-session-list/user-session-list.types.js'
import type { UserSession } from '@/register.js'
import { successOutcome } from '@/support/test/fixtures/data-outcome.js'

export function makeUserSession(overrides: Partial<UserSession> = {}): UserSession {
  return {
    current: true,
    device: 'Chrome on macOS',
    last_used_at: '2026-09-07T09:41:33.000Z',
    location: 'São Paulo, Brasil',
    method: '__SESSION_METHOD__',
    session_id: 'ses_00UTbTz3Q02vbMIZo4Vbukdc',
    ...overrides,
  }
}

/** The session in use, and one more on a phone. */
export function makeUserSessions(): UserSession[] {
  return [
    makeUserSession(),
    makeUserSession({
      current: false,
      device: 'Safari on iOS',
      location: null,
      method: '__OTHER_SESSION_METHOD__',
      session_id: 'ses_00UTbU0Bu02xMA93d06bFB9E',
    }),
  ]
}

/** The sessions as the app reads them: one page, the last, unless a case says more. */
export function makeUserSessionsRead(
  outcome: DataOutcome<UserSession[]> = successOutcome(makeUserSessions()),
  more: Partial<Omit<UserSessionsRead, 'outcome'>> = {},
): UserSessionsRead {
  return {
    failedMore: false,
    hasMore: false,
    loadingMore: false,
    onLoadMore: vi.fn(),
    outcome,
    ...more,
  }
}
