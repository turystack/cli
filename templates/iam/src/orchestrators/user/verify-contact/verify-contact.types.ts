// turystack:file-if email_verification
import type { ReaderOf } from '@turystack/nestjs-context'

import type { OtpChannel, OtpCode } from '@/entities/otp/index.js'
import type { User } from '@/entities/user/index.js'

export type VerifyContactOrchestratorInput = {
  channel: OtpChannel
  code: OtpCode
  user_id: User['user_id']
}

export type VerifyContactOrchestratorOptions = {
  reader: ReaderOf<'person'>
}
