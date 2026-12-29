// turystack:file-if company
import type { z } from 'zod'

import type { transactionSchema } from '@turystack/nestjs-oauth/contract'

export type GetSignInIdentityInput = {
  transaction_id: z.infer<typeof transactionSchema>['transaction_id']
}
