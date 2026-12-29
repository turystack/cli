import type { z } from 'zod'

import type { transactionSchema } from '@turystack/nestjs-oauth/contract'

import type { User } from '@/entities/user/index.js'

export type CompleteAuthorizationInput = {
  context: Record<string, string | null>
  transaction_id: z.infer<typeof transactionSchema>['transaction_id']
  user_id: User['user_id']
}
