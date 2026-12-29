import { describe, expect, it } from 'vitest'

import { iamExceptions } from '@/support/iam.exceptions.js'

import {
  mockSession,
  REFRESH_GRACE_SECONDS,
  Session,
} from '@/entities/session/index.js'

const NOW = new Date('2026-09-07T09:41:33.000Z')

const SECOND = 1000

function rotated(secondsAgo: number) {
  return mockSession({
    last_used_at: new Date(NOW.getTime() - secondsAgo * SECOND),
    previous_refresh_token_hash: 'previous-hash',
  })
}

describe('Session', () => {
  describe('isLive', () => {
    it('is live while active and before its deadline', () => {
      expect(mockSession().isLive(NOW)).toBe(true)
    })

    it('is not live once revoked or past its deadline', () => {
      expect(
        mockSession({
          status: 'revoked',
        }).isLive(NOW),
      ).toBe(false)
      expect(
        mockSession({
          expires_at: NOW,
        }).isLive(NOW),
      ).toBe(false)
    })
  })

  describe('rotationOf', () => {
    it('rotates on the current refresh token', () => {
      expect(mockSession().rotationOf('current-hash', NOW)).toBe('rotate')
    })

    it(`replays the token it just replaced within ${REFRESH_GRACE_SECONDS} seconds`, () => {
      expect(
        rotated(REFRESH_GRACE_SECONDS).rotationOf('previous-hash', NOW),
      ).toBe('replay')
    })

    it('treats the replaced token past the grace as a reuse', () => {
      expect(
        rotated(REFRESH_GRACE_SECONDS + 1).rotationOf('previous-hash', NOW),
      ).toBe('reuse')
    })

    it('refuses a token it never issued', () => {
      expect(rotated(0).rotationOf('unknown-hash', NOW)).toBe('refuse')
    })

    it('refuses any token once the session is no longer live', () => {
      expect(
        mockSession({
          status: 'revoked',
        }).rotationOf('current-hash', NOW),
      ).toBe('refuse')
    })
  })

  describe('guards', () => {
    it('answers not found for a session of another person', () => {
      const session = mockSession()

      expect(() => session.checkIfOwnedBy(session.user_id)).not.toThrow()
      expect(() =>
        session.checkIfOwnedBy('usr_00UTbT92O02dwHTRTFRxWLTM'),
      ).toThrow(iamExceptions.sessionNotFound)
    })

    it('answers not found for a session that is no longer live', () => {
      expect(() => mockSession().checkIfLive(NOW)).not.toThrow()
      expect(() =>
        mockSession({
          expires_at: NOW,
        }).checkIfLive(NOW),
      ).toThrow(iamExceptions.sessionNotFound)
    })
  })

  describe('describe', () => {
    it('shows the session without its token hashes, marking the current one', () => {
      const session = mockSession()

      expect(session.describe(session.session_id)).toEqual({
        client: 'customer',
        created_at: session.created_at,
        current: true,
        device: 'Chrome on macOS',
        expires_at: session.expires_at,
        last_used_at: session.last_used_at,
        location: null,
        method: '__SESSION_METHOD__',
        session_id: session.session_id,
      })
      expect(session.describe(undefined).current).toBe(false)
    })
  })

  describe('deviceOf', () => {
    it.each([
      [
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36',
        'Chrome on macOS',
      ],
      [
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36 Edg/130.0',
        'Edge on Windows',
      ],
      [
        'Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36 OPR/115.0',
        'Opera on Windows',
      ],
      [
        'Mozilla/5.0 (X11; Linux x86_64; rv:132.0) Gecko/20100101 Firefox/132.0',
        'Firefox on Linux',
      ],
      [
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
        'Safari on iOS',
      ],
      [
        'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) CriOS/130.0 Mobile Safari/537.36',
        'Chrome on Android',
      ],
    ])('reads %s as %s', (userAgent, device) => {
      expect(Session.deviceOf(userAgent)).toBe(device)
    })

    it('names the browser alone when the system is unknown', () => {
      expect(Session.deviceOf('Firefox/132.0')).toBe('Firefox')
    })

    it('names the system alone when the browser is unknown', () => {
      expect(Session.deviceOf('SomeApp/1.0 (Windows NT 10.0)')).toBe('Windows')
    })

    it('names nothing for an agent it does not recognize, or none', () => {
      expect(Session.deviceOf('curl/8.7.1')).toBeNull()
      expect(Session.deviceOf(null)).toBeNull()
    })
  })
})
