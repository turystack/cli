// turystack:file-if sign_in_password
import type { ReaderOf } from '@turystack/nestjs-context'

import type { Session } from '@/entities/session/index.js'
import type { Password, User } from '@/entities/user/index.js'

export type ChangePasswordOrchestratorInput = {
  current_password?: Password
  password: Password
  // The session the change is made from stays signed in.
  session_id?: Session['session_id']
  user_id: User['user_id']
}

export type ChangePasswordOrchestratorOptions = {
  reader: ReaderOf<'person'>
}
