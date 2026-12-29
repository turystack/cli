import type { z } from 'zod'

import type { OtpCodeSchema } from '@turystack/fields'

import type {
  otpChannelSchema,
  otpDispatchSchema,
  otpPurposeSchema,
} from '@/entities/otp/otp.schema.js'

export type OtpChannel = z.infer<typeof otpChannelSchema>

export type OtpDispatch = z.infer<typeof otpDispatchSchema>

export type OtpPurpose = z.infer<typeof otpPurposeSchema>

export type OtpCode = z.output<ReturnType<typeof OtpCodeSchema>>
