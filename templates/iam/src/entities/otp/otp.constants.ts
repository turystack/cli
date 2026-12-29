// turystack:if account_code && email_proof && phone_proof
import type { OtpChannel, OtpPurpose } from '@/entities/otp/otp.types.js'

// turystack:end
// turystack:if account_code && phone_proof && !email_proof || account_code && contact_code && !phone_proof || account_code && !phone
import type { OtpPurpose } from '@/entities/otp/otp.types.js'

// turystack:end
// Wrong tries a code takes before it is refused like a wrong one, whatever is typed next.
export const MAX_OTP_ATTEMPTS = 5

// Digits in a code.
export const OTP_CODE_LENGTH = 6

// How long a code is accepted after it is issued.
export const CODE_TIME_TO_LIVE_MINUTES = 10

// How long after a code another one may go to the same target for the same purpose: the server refuses sooner, and the screen counts it down.
export const OTP_RESEND_WAIT_SECONDS = 60

// How many codes of one purpose one target may be sent in a window. Past it the request is refused and nothing is sent.
export const OTP_ISSUE_LIMITS = {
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
} as const
// turystack:if account_code
// turystack:if phone_proof || contact_code || !phone

// The codes that prove a contact the account does not hold yet.
export const NEW_CONTACT_PURPOSES: readonly OtpPurpose[] = [
// turystack:if email_proof
  'email_change',
// turystack:end
// turystack:if phone_proof
  'phone_change',
// turystack:end
// turystack:if contact_code
  'sign_up',
// turystack:end
]
// turystack:end
// turystack:if email_proof && phone_proof

// Which contacts the code of an account is sent to, by what it is for.
export const ACCOUNT_CODE_CHANNELS = {
// turystack:if sign_in_password
  password_reset: [
// turystack:if recovery_email
    'email',
// turystack:end
// turystack:if recovery_phone
    'whatsapp',
// turystack:end
  ],
// turystack:end
// turystack:if sign_in_code
  sign_in: [
// turystack:if sign_in_email_code
    'email',
// turystack:end
// turystack:if sign_in_phone_code
    'whatsapp',
// turystack:end
  ],
// turystack:end
} as const satisfies Partial<Record<OtpPurpose, readonly OtpChannel[]>>
// turystack:end
// turystack:end
