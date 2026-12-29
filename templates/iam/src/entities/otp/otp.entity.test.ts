import { describe, expect, it } from 'vitest'

import { iamExceptions } from '@/support/iam.exceptions.js'

import {
  CODE_TIME_TO_LIVE_MINUTES,
  MAX_OTP_ATTEMPTS,
  mockOtp,
// turystack:if account_code && phone_proof || account_code && contact_code || account_code && !phone
  NEW_CONTACT_PURPOSES,
// turystack:end
  OTP_CODE_LENGTH,
  OTP_ISSUE_LIMITS,
  OTP_RESEND_WAIT_SECONDS,
  Otp,
  type OtpPurpose,
} from '@/entities/otp/index.js'

const NOW = new Date('2026-09-07T09:41:00.000Z')

const MINUTE = 60_000

const PURPOSES = Object.keys(OTP_ISSUE_LIMITS) as OtpPurpose[]

describe('Otp', () => {
  describe('readers', () => {
    it('is spent once consumed', () => {
      expect(mockOtp().isSpent()).toBe(false)
      expect(
        mockOtp({
          consumed_at: NOW,
        }).isSpent(),
      ).toBe(true)
    })

    it(`is spent after ${MAX_OTP_ATTEMPTS} wrong tries, not before`, () => {
      expect(
        mockOtp({
          attempts: MAX_OTP_ATTEMPTS - 1,
        }).isSpent(),
      ).toBe(false)
      expect(
        mockOtp({
          attempts: MAX_OTP_ATTEMPTS,
        }).isSpent(),
      ).toBe(true)
    })

    it('has expired from its deadline on', () => {
      expect(
        mockOtp({
          expires_at: new Date(NOW.getTime() + 1),
        }).hasExpired(NOW),
      ).toBe(false)
      expect(
        mockOtp({
          expires_at: NOW,
        }).hasExpired(NOW),
      ).toBe(true)
    })

    it('is usable only when neither spent nor expired', () => {
      expect(mockOtp().isUsable(NOW)).toBe(true)
      expect(
        mockOtp({
          consumed_at: NOW,
        }).isUsable(NOW),
      ).toBe(false)
      expect(
        mockOtp({
          expires_at: NOW,
        }).isUsable(NOW),
      ).toBe(false)
    })
  })

  describe('checkIfUsable', () => {
    it('lets a usable code through', () => {
      expect(() => mockOtp().checkIfUsable(NOW)).not.toThrow()
    })

    it('refuses a spent code', () => {
      const otp = mockOtp({
        consumed_at: NOW,
      })

      expect(() => otp.checkIfUsable(NOW)).toThrow(iamExceptions.__OTP_REFUSAL__)
    })

    it('refuses an expired verification code as a failed verification', () => {
      const otp = mockOtp({
        expires_at: NOW,
// turystack:if email_proof
        purpose: 'email_change',
// turystack:else
        purpose: 'phone_change',
// turystack:end
      })

      expect(() => otp.checkIfUsable(NOW)).toThrow(
        iamExceptions.verificationFailed,
      )
    })
  })

  describe('verifyCode', () => {
    it('accepts the code its hash was made from and refuses any other', async () => {
      const otp = mockOtp({
        code_hash: await Otp.hash('123456'),
      })

      await expect(otp.verifyCode('123456')).resolves.toBe(true)
      await expect(otp.verifyCode('654321')).resolves.toBe(false)
    })
  })

  describe('static helpers', () => {
    it(`generates a code of ${OTP_CODE_LENGTH} digits, zeros kept`, () => {
      for (let draw = 0; draw < 50; draw += 1) {
        expect(Otp.generateCode()).toMatch(/^\d{6}$/u)
      }
    })

    it(`expires a code ${CODE_TIME_TO_LIVE_MINUTES} minutes after it is issued`, () => {
      expect(Otp.expiryFrom(NOW)).toEqual(
        new Date(NOW.getTime() + CODE_TIME_TO_LIVE_MINUTES * MINUTE),
      )
    })

    it.each(PURPOSES)(
      'opens the %s window as far back as its limit reaches',
      (purpose) => {
        expect(Otp.issueWindowStart(purpose, NOW)).toEqual(
          new Date(
            NOW.getTime() - OTP_ISSUE_LIMITS[purpose].window_minutes * MINUTE,
          ),
        )
      },
    )

// turystack:if sign_in_password
    it('counts password reset codes over an hour', () => {
      expect(Otp.issueWindowStart('password_reset', NOW)).toEqual(
        new Date(NOW.getTime() - 60 * MINUTE),
      )
    })
// turystack:end
// turystack:if sign_in_code
    it('counts sign-in codes over fifteen minutes', () => {
      expect(Otp.issueWindowStart('sign_in', NOW)).toEqual(
        new Date(NOW.getTime() - 15 * MINUTE),
      )
    })
// turystack:end
  })

  describe('the limits the product decided', () => {
    it('holds how many codes of each purpose one target takes per window, and 5 tries per code', () => {
      expect(OTP_ISSUE_LIMITS).toEqual({
// turystack:if email_proof
        email_change: {
          limit: 5,
          window_minutes: 15,
        },
// turystack:end
// turystack:if email_verification
        email_verification: {
          limit: 5,
          window_minutes: 15,
        },
// turystack:end
// turystack:if sign_in_password
        password_reset: {
          limit: 3,
          window_minutes: 60,
        },
// turystack:end
// turystack:if phone_proof
        phone_change: {
          limit: 3,
          window_minutes: 15,
        },
// turystack:end
// turystack:if phone && !phone_proof
        phone_verification: {
          limit: 3,
          window_minutes: 15,
        },
// turystack:end
// turystack:if sign_in_code
        sign_in: {
          limit: 5,
          window_minutes: 15,
        },
// turystack:end
// turystack:if contact_code
        sign_up: {
          limit: 5,
          window_minutes: 15,
        },
// turystack:end
      })
      expect(MAX_OTP_ATTEMPTS).toBe(5)
    })
  })

  describe('checkIfCanIssue', () => {
    const ISSUED_NOW = new Date('2026-09-07T09:41:00.000Z')

    // Codes a minute and a half apart, the last one past its resend wait.
    function issued(count: number): Date[] {
      return Array.from(
        {
          length: count,
        },
        (_, index) =>
          new Date(ISSUED_NOW.getTime() - (count - index) * 90_000),
      )
    }

    it.each(PURPOSES)('issues a %s code while under its limit', (purpose) => {
      expect(() =>
        Otp.checkIfCanIssue(
          purpose,
          issued(OTP_ISSUE_LIMITS[purpose].limit - 1),
          ISSUED_NOW,
        ),
      ).not.toThrow()
    })

    it.each(PURPOSES)(
      'refuses a %s code once its limit is reached, until the oldest that counts leaves the window',
      (purpose) => {
        const issueLimit = OTP_ISSUE_LIMITS[purpose]

        expect(() =>
          Otp.checkIfCanIssue(purpose, issued(issueLimit.limit), ISSUED_NOW),
        ).toThrow(
          expect.objectContaining({
            code: 'iam.otp_limit_exceeded',
            metadata: expect.objectContaining({
              retry_after: issueLimit.window_minutes * 60 - issueLimit.limit * 90,
            }),
          }),
        )
      },
    )

    it('refuses another code before the resend wait passes, and issues it once it did', () => {
      const [wait, over] = [
        OTP_RESEND_WAIT_SECONDS - 1,
        OTP_RESEND_WAIT_SECONDS,
      ].map((seconds) => [
        new Date(ISSUED_NOW.getTime() - seconds * 1000),
      ])

      expect(() =>
        Otp.checkIfCanIssue('__OTP_PURPOSE__', wait ?? [], ISSUED_NOW),
      ).toThrow(iamExceptions.otpLimitExceeded)
      expect(() =>
        Otp.checkIfCanIssue('__OTP_PURPOSE__', over ?? [], ISSUED_NOW),
      ).not.toThrow()
    })
  })

  describe('dispatchOf', () => {
    it('says where the code went, masked, until when it works and when another may be asked', () => {
      const now = new Date('2026-09-07T09:41:00.000Z')

// turystack:if email_proof
      expect(Otp.dispatchOf('email', 'ana@acme.test', now)).toEqual({
        channel: 'email',
// turystack:else
      expect(Otp.dispatchOf('whatsapp', 'ana@acme.test', now)).toEqual({
        channel: 'whatsapp',
// turystack:end
        destination: 'a•••@acme.test',
        expires_at: new Date('2026-09-07T09:51:00.000Z'),
        resend_available_at: new Date('2026-09-07T09:42:00.000Z'),
      })
      expect(Otp.maskDestination('+5511987654321')).toBe('•••• 4321')
    })
  })

// turystack:if account_code
  describe('refusalOf', () => {
    it.each([
// turystack:if email_proof
      'email_change',
// turystack:end
// turystack:if email_verification
      'email_verification',
// turystack:end
// turystack:if phone_proof
      'phone_change',
// turystack:end
// turystack:if phone && !phone_proof && !contact_code
      'phone_verification',
// turystack:end
// turystack:if contact_code
      'sign_up',
// turystack:end
    ] as const)('refuses a %s code as a failed verification', (purpose) => {
      expect(Otp.refusalOf(purpose)).toBeInstanceOf(
        iamExceptions.verificationFailed,
      )
    })

    it.each([
// turystack:if sign_in_code
      'sign_in',
// turystack:end
// turystack:if sign_in_password
      'password_reset',
// turystack:end
    ] as const)('refuses a %s code as a wrong code', (purpose) => {
      expect(Otp.refusalOf(purpose)).toBeInstanceOf(iamExceptions.invalidCode)
    })
  })

// turystack:end
// turystack:if account_code
// turystack:if phone_proof || contact_code || !phone
  describe('goesToHeldContact', () => {
    it('sends a code for a new contact there, every other code to a contact held', () => {
      for (const purpose of NEW_CONTACT_PURPOSES) {
        expect(Otp.goesToHeldContact(purpose)).toBe(false)
      }

// turystack:if sign_in_password
      expect(Otp.goesToHeldContact('password_reset')).toBe(true)
// turystack:end
// turystack:if sign_in_code
      expect(Otp.goesToHeldContact('sign_in')).toBe(true)
// turystack:end
    })
  })
// turystack:else
  describe('goesToHeldEmail', () => {
    it('sends an e-mail change code to the new address, every other code to the one held', () => {
      expect(Otp.goesToHeldEmail('email_change')).toBe(false)

      for (const purpose of [
// turystack:if email_verification
        'email_verification',
// turystack:end
// turystack:if sign_in_password
        'password_reset',
// turystack:end
// turystack:if sign_in_code
        'sign_in',
// turystack:end
      ] as const) {
        expect(Otp.goesToHeldEmail(purpose)).toBe(true)
      }
    })
  })
// turystack:end
// turystack:if email_proof && phone_proof

  describe('goesTo', () => {
// turystack:if sign_in_password
    it('recovers a password by the contacts the product allows, and by no other', () => {
      expect(Otp.goesTo('password_reset', 'ana@acme.test')).toBe(
// turystack:if recovery_email
        true,
// turystack:else
        false,
// turystack:end
      )
      expect(Otp.goesTo('password_reset', '+5511998877665')).toBe(
// turystack:if recovery_phone
        true,
// turystack:else
        false,
// turystack:end
      )
    })
// turystack:end
// turystack:if sign_in_code
    it('signs in by the contacts the product allows, and by no other', () => {
      expect(Otp.goesTo('sign_in', 'ana@acme.test')).toBe(
// turystack:if sign_in_email_code
        true,
// turystack:else
        false,
// turystack:end
      )
      expect(Otp.goesTo('sign_in', '+5511998877665')).toBe(
// turystack:if sign_in_phone_code
        true,
// turystack:else
        false,
// turystack:end
      )
    })
// turystack:end
  })
// turystack:end
// turystack:end
})
