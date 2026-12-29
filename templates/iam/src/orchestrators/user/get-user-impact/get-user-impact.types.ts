import type { ReaderOf } from '@turystack/nestjs-context'

import type { User } from '@/entities/user/index.js'

export type GetUserImpactOrchestratorInput = Pick<User, 'user_id'> & {
  action: 'delete_account'
}

export type GetUserImpactOrchestratorOptions = {
  reader: ReaderOf<'person'>
}
