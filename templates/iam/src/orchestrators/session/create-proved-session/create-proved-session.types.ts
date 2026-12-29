// turystack:if sign_in_password
import type { User } from '@/entities/user/index.js'
import type { CreateSessionInput } from '@/use-cases/session/create-session/index.js'

export type CreateProvedSessionOrchestratorInput = CreateSessionInput & {
  // As it stood when the person proved themselves.
  password_changed_at: User['password_changed_at']
}
// turystack:else
import type { CreateSessionInput } from '@/use-cases/session/create-session/index.js'

export type CreateProvedSessionOrchestratorInput = CreateSessionInput
// turystack:end
