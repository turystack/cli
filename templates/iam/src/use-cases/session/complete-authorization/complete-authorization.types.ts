import type { z } from 'zod'

import type { transactionSchema } from '@turystack/nestjs-oauth/contract'

import type { User } from '@/entities/user/index.js'

export type CompleteAuthorizationInput = {
  // Several organizations: the browser goes to choose one before the code is minted.
  choose?: boolean
  context: Record<string, string | null>
  transaction_id: z.infer<typeof transactionSchema>['transaction_id']
  user_id: User['user_id']
}
