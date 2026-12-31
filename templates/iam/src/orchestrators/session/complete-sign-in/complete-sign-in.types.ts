import type { z } from 'zod'

import type { transactionSchema } from '@turystack/nestjs-oauth/contract'

// turystack:if company && open_sign_up
import type { Organization } from '@/entities/organization/index.js'
// turystack:end
import type { SessionMethod } from '@/entities/session/index.js'
import type { User } from '@/entities/user/index.js'

export type CompleteSignInOrchestratorInput = {
  method: SessionMethod
// turystack:if company && open_sign_up
  // The organization a sign-up just founded: the session opens there, whatever else the person belongs to.
  organization_id?: Organization['organization_id']
// turystack:end
// turystack:if sign_in_password
  // As it stood when the person proved themselves: the session opens only while it stands.
  password_changed_at: User['password_changed_at']
// turystack:end
  transaction_id: z.infer<typeof transactionSchema>['transaction_id']
  user_id: User['user_id']
}
