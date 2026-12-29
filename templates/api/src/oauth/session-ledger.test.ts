import { describe, expect, it, vi } from 'vitest'

import type {
  CreateProvedSessionOrchestrator,
  RevokeSessionsUseCase,
  RotateSessionUseCase,
} from '__SCOPE__/iam'

import { SessionLedger } from '@/oauth/session-ledger.js'

// turystack:if company
const CLIENT = 'console'
// turystack:else
const CLIENT = 'customer'
// turystack:end
const SESSION = {
  session_id: 'ses_00UTbTz3Q02vbMIZo4Vbukdc',
}
const EXPIRES_AT = Date.parse('2026-10-07T09:41:33.000Z')

const OPENING: Parameters<SessionLedger['open']>[0] = {
  client_id: CLIENT,
  context: {},
  expires_at: EXPIRES_AT,
  ip_address: '189.40.12.77',
  refresh_token_hash: 'current-hash',
  user_agent: 'Mozilla/5.0',
  user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
}

function sessionLedger() {
  const openSession = {
    execute: vi.fn().mockResolvedValue(SESSION),
  }
  const rotateSession = {
    execute: vi.fn().mockResolvedValue({
      outcome: 'refused',
    }),
  }
  const revokeSessions = {
    execute: vi.fn().mockResolvedValue({
      revoked: 1,
    }),
  }

  return {
    ledger: new SessionLedger(
      openSession as unknown as CreateProvedSessionOrchestrator,
      rotateSession as unknown as RotateSessionUseCase,
      revokeSessions as unknown as RevokeSessionsUseCase,
    ),
    openSession,
    revokeSessions,
    rotateSession,
  }
}

describe('SessionLedger', () => {
  describe('open', () => {
// turystack:if company
    it('opens a session in no organization when the sign-in resolved no scope', async () => {
// turystack:else
    it('opens a session when the sign-in names no method', async () => {
// turystack:end
      const { ledger, openSession } = sessionLedger()

      await expect(ledger.open(OPENING)).resolves.toEqual(SESSION)
      expect(openSession.execute).toHaveBeenCalledWith({
        client: CLIENT,
        expires_at: new Date(EXPIRES_AT),
        ip_address: '189.40.12.77',
        method: '__SESSION_METHOD__',
// turystack:if company
        organization_id: null,
// turystack:end
// turystack:if sign_in_password
        password_changed_at: null,
// turystack:end
        refresh_token_hash: 'current-hash',
        user_agent: 'Mozilla/5.0',
        user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
// turystack:if workspaces
        workspace_id: null,
// turystack:end
      })
    })

// turystack:if company
    it('opens the session in the scope and with the method the sign-in resolved', async () => {
// turystack:else
    it('opens the session with the method the sign-in resolved', async () => {
// turystack:end
      const { ledger, openSession } = sessionLedger()

      await ledger.open({
        ...OPENING,
        client_id: 'backoffice',
        context: {
          method: '__OTHER_SESSION_METHOD__',
// turystack:if company
          organization_id: 'org_00UTbS6uO030GzsnP45TGzmy',
// turystack:end
// turystack:if sign_in_password
          password_changed_at: '2026-09-02T10:00:00.000Z',
// turystack:end
// turystack:if workspaces
          workspace_id: 'wks_00UTbSSHa02u9JdR1lZSjsKO',
// turystack:end
        },
      })

      expect(openSession.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          client: 'backoffice',
          method: '__OTHER_SESSION_METHOD__',
// turystack:if company
          organization_id: 'org_00UTbS6uO030GzsnP45TGzmy',
// turystack:end
// turystack:if sign_in_password
          password_changed_at: new Date('2026-09-02T10:00:00.000Z'),
// turystack:end
// turystack:if workspaces
          workspace_id: 'wks_00UTbSSHa02u9JdR1lZSjsKO',
// turystack:end
        }),
      )
    })

    it('opens nothing for a client the session table does not know', async () => {
      const { ledger, openSession } = sessionLedger()

      await expect(
        ledger.open({
          ...OPENING,
          client_id: 'unknown-client',
        }),
      ).rejects.toThrow()
      expect(openSession.execute).not.toHaveBeenCalled()
    })
  })

  describe('rotate', () => {
    it('rotates the session with the next hash and its new deadline', async () => {
      const { ledger, rotateSession } = sessionLedger()

      await expect(
        ledger.rotate({
          expires_at: EXPIRES_AT,
          next_refresh_token_hash: 'next-hash',
          refresh_token_hash: 'current-hash',
        }),
      ).resolves.toEqual({
        outcome: 'refused',
      })
      expect(rotateSession.execute).toHaveBeenCalledWith({
        client: undefined,
        expires_at: new Date(EXPIRES_AT),
        next_refresh_token_hash: 'next-hash',
        refresh_token_hash: 'current-hash',
      }, {
        reader: {
          kind: 'system',
        },
      })
    })

    it('hands over the client that asked, and refuses one the session table does not know before anything is written', async () => {
      const { ledger, rotateSession } = sessionLedger()
      const rotation = {
        expires_at: EXPIRES_AT,
        next_refresh_token_hash: 'next-hash',
        refresh_token_hash: 'current-hash',
      }

      await expect(
        ledger.rotate({
          ...rotation,
          client_id: 'unknown-client',
        }),
      ).resolves.toEqual({
        outcome: 'refused',
      })
      expect(rotateSession.execute).not.toHaveBeenCalled()

      await ledger.rotate({
        ...rotation,
        client_id: 'backoffice',
      })

      expect(rotateSession.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          client: 'backoffice',
        }), {
        reader: {
          kind: 'system',
        },
      })
    })
  })

  describe('revoke', () => {
    it('revokes the session the refresh token belongs to, and returns nothing', async () => {
      const { ledger, revokeSessions } = sessionLedger()

      await expect(
        ledger.revoke({
          refresh_token_hash: 'current-hash',
        }),
      ).resolves.toBeUndefined()
      expect(revokeSessions.execute).toHaveBeenCalledWith({
        client: undefined,
        refresh_token_hash: 'current-hash',
      }, {
        reader: {
          kind: 'system',
        },
      })
    })

    it('hands over the client the sign-out came from, and revokes nothing for one the session table does not know', async () => {
      const { ledger, revokeSessions } = sessionLedger()

      await ledger.revoke({
        client_id: 'unknown-client',
        refresh_token_hash: 'current-hash',
      })

      expect(revokeSessions.execute).not.toHaveBeenCalled()

      await ledger.revoke({
        client_id: CLIENT,
        refresh_token_hash: 'current-hash',
      })

      expect(revokeSessions.execute).toHaveBeenCalledWith({
        client: CLIENT,
        refresh_token_hash: 'current-hash',
      }, {
        reader: {
          kind: 'system',
        },
      })
    })
  })
})
