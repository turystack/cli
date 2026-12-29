// turystack:file-if sign_in_password || sign_in_code || contact_code
import type { OtpDispatch } from '@/~sdk/types/otp-dispatch'

/** A code that went out: when another may be asked, and when this one stops being accepted. */
export type SentCode = Pick<OtpDispatch, 'expires_at' | 'resend_available_at'>
