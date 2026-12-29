import type { z } from 'zod'

import type { transactionSchema } from '@turystack/nestjs-oauth/contract'

export type GetSignInClientInput = {
  transaction_id: z.infer<typeof transactionSchema>['transaction_id']
}
