import { z } from 'zod'

import { CodeDispatchSchema, PrefixedIdSchema } from '@turystack/fields'

import { OTP_CHANNELS, OTP_PURPOSES } from '__SCOPE__/database'

import { userSchema } from '@/entities/user/user.schema.js'

export const otpPurposeSchema = z.enum(OTP_PURPOSES).meta({
  description: 'Code purpose',
  example: '__OTP_PURPOSE__',
  id: 'OtpPurpose',
})

export const otpChannelSchema = z.enum(OTP_CHANNELS).meta({
  description: 'Delivery channel',
// turystack:if email_proof
  example: 'email',
// turystack:else
  example: 'whatsapp',
// turystack:end
  id: 'OtpChannel',
})

export const otpSchema = z.object({
  otp_id: PrefixedIdSchema('otp').meta({
    description: 'Code id',
    example: 'otp_00UTbTj2G02x1IssiKt1PhOS',
  }),
  // Null when no account held the target: recorded, so the limits count it, and never sent.
  user_id: userSchema.shape.user_id.nullable().meta({
    description: 'Owner; null when no account held the target',
    example: 'usr_00UTbTGAj02vptbQdLyYx7M8',
  }),
  purpose: otpPurposeSchema,
  channel: otpChannelSchema,
  target: z.string().meta({
    description: 'Address the code went to',
    example: 'ana@acme.com',
  }),
  code_hash: z.string().meta({
    description: 'Hashed code',
    example:
      '9c2f4e1a7b3d5f60a8e1c4b7d2f9e3a1:5d8a1f3c7e9b2d4f6a0c8e1b3d5f7a9c',
  }),
  attempts: z.number().meta({
    description: 'Failed verifications',
    example: 0,
  }),
  expires_at: z.date().meta({
    description: 'Expiry',
    example: '2026-09-07T09:51:00.000Z',
  }),
  consumed_at: z.date().nullable().meta({
    description: 'Consumption; null while usable',
    example: null,
  }),
  created_at: z.date().meta({
    description: 'Issue instant',
    example: '2026-09-07T09:41:00.000Z',
  }),
})

// turystack:if contact_code
// Only a code that was sent is announced; one of a sign-up has no owner yet.
// turystack:else
// Only a code that was sent is announced, and one always has its owner.
// turystack:end
export const otpEventDataSchema = otpSchema
  .pick({
    otp_id: true,
    user_id: true,
    purpose: true,
    channel: true,
    target: true,
    attempts: true,
    expires_at: true,
    consumed_at: true,
    created_at: true,
  })
// turystack:if !contact_code
  .extend({
    user_id: userSchema.shape.user_id,
  })
// turystack:end

// What a code's message is written with; the code itself is in no table and no event.
export const otpCodeNotificationSchema = z.object({
  code: z.string().min(1).meta({
    description: 'One-time code',
    example: '482913',
  }),
  purpose: otpPurposeSchema,
})

// What a route that sent a code answers, the same whether or not one went out.
export const otpDispatchSchema = CodeDispatchSchema(OTP_CHANNELS, {
  description: 'Code sent: where, until when, when to resend',
  id: 'OtpDispatch',
})
