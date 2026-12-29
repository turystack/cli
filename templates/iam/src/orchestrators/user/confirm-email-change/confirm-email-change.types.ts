// turystack:file-if email_proof
import type { ReaderOf } from '@turystack/nestjs-context'

import type { OtpCode } from '@/entities/otp/index.js'
import type { User } from '@/entities/user/index.js'

export type ConfirmEmailChangeOrchestratorInput = {
  code: OtpCode
// turystack:if email_required
  email: User['email']
// turystack:else
  email: NonNullable<User['email']>
// turystack:end
  user_id: User['user_id']
}

export type ConfirmEmailChangeOrchestratorOptions = {
  reader: ReaderOf<'person'>
}
