import { defineEvent, eventIdentifierSchema } from '@turystack/nestjs-events'

import { otpEventDataSchema } from '@/entities/otp/otp.schema.js'

const otpEventSchema = otpEventDataSchema
  .extend({
    identifier: eventIdentifierSchema,
  })
  .strict()

export const OtpCreated = defineEvent('iam.otp_created', otpEventSchema, {
  identifier: (otp) => [otp.otp_id],
})

export const OtpConsumed = defineEvent('iam.otp_consumed', otpEventSchema, {
  identifier: (otp) => [otp.otp_id, 'consumed'],
})
