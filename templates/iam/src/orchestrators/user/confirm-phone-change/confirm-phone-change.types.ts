// turystack:file-if phone_proof
import type { ReaderOf } from '@turystack/nestjs-context'

import type { OtpCode } from '@/entities/otp/index.js'
import type { User } from '@/entities/user/index.js'

export type ConfirmPhoneChangeOrchestratorInput = {
  code: OtpCode
  phone: NonNullable<User['phone']>
  user_id: User['user_id']
}

export type ConfirmPhoneChangeOrchestratorOptions = {
  reader: ReaderOf<'person'>
}
