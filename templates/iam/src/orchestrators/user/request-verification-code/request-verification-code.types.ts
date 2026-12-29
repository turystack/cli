// turystack:file-if email_verification
import type { ReaderOf } from '@turystack/nestjs-context'

import type { OtpChannel } from '@/entities/otp/index.js'
import type { User } from '@/entities/user/index.js'

export type RequestVerificationCodeOrchestratorInput = {
  channel: OtpChannel
  user_id: User['user_id']
}

export type RequestVerificationCodeOrchestratorOptions = {
  reader: ReaderOf<'person'>
}
