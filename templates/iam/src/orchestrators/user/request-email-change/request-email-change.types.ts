// turystack:file-if email_proof
import type { ReaderOf } from '@turystack/nestjs-context'

import type { User } from '@/entities/user/index.js'

export type RequestEmailChangeOrchestratorInput = {
// turystack:if email_required
  email: User['email']
// turystack:else
  email: NonNullable<User['email']>
// turystack:end
  user_id: User['user_id']
}

export type RequestEmailChangeOrchestratorOptions = {
  reader: ReaderOf<'person'>
}
