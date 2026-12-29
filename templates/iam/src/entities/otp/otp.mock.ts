import type { z } from 'zod'

import { Otp } from '@/entities/otp/otp.entity.js'
import type { otpSchema } from '@/entities/otp/otp.schema.js'

export function mockOtp(overrides: Partial<z.infer<typeof otpSchema>> = {}): Otp {
  return new Otp({
    attempts: 0,
// turystack:if email_proof
    channel: 'email',
// turystack:else
    channel: 'whatsapp',
// turystack:end
    code_hash: 'salt:key',
    consumed_at: null,
    created_at: new Date('2026-09-07T09:41:00.000Z'),
    expires_at: new Date('2100-01-01T00:00:00.000Z'),
    otp_id: 'otp_00UTbTj2G02x1IssiKt1PhOS',
    purpose: '__OTP_PURPOSE__',
// turystack:if email_proof
    target: 'ana@acme.test',
// turystack:else
    target: '+5511998877665',
// turystack:end
    user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
    ...overrides,
  })
}
