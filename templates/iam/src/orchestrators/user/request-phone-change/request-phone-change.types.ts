// turystack:file-if phone_proof
import type { ReaderOf } from '@turystack/nestjs-context'

import type { User } from '@/entities/user/index.js'

export type RequestPhoneChangeOrchestratorInput = {
  phone: NonNullable<User['phone']>
  user_id: User['user_id']
}

export type RequestPhoneChangeOrchestratorOptions = {
  reader: ReaderOf<'person'>
}
