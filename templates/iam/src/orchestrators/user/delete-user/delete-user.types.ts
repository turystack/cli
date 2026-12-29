import type { ReaderOf } from '@turystack/nestjs-context'

import type { User } from '@/entities/user/index.js'

export type DeleteUserOrchestratorInput = Pick<User, 'user_id'>

export type DeleteUserOrchestratorOptions = {
  reader: ReaderOf<'person'>
}
