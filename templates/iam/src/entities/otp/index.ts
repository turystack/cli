export {
  CODE_TIME_TO_LIVE_MINUTES,
  MAX_OTP_ATTEMPTS,
  OTP_CODE_LENGTH,
  OTP_ISSUE_LIMITS,
// turystack:if account_code
// turystack:if email_proof && phone_proof
  ACCOUNT_CODE_CHANNELS,
// turystack:end
// turystack:if phone_proof || contact_code || !phone
  NEW_CONTACT_PURPOSES,
// turystack:end
// turystack:end
  OTP_RESEND_WAIT_SECONDS,
} from '@/entities/otp/otp.constants.js'
export { Otp } from '@/entities/otp/otp.entity.js'
export { mockOtp } from '@/entities/otp/otp.mock.js'
export {
  otpChannelSchema,
  otpDispatchSchema,
  otpEventDataSchema,
  otpPurposeSchema,
  otpCodeNotificationSchema,
  otpSchema,
} from '@/entities/otp/otp.schema.js'
export type {
  OtpChannel,
  OtpCode,
  OtpDispatch,
  OtpPurpose,
} from '@/entities/otp/otp.types.js'
export {
  OtpConsumed,
  OtpCreated,
} from '@/entities/otp/otp.event.js'
