// turystack:file-if open_sign_up
import type { z } from 'zod'

import type { transactionSchema } from '@turystack/nestjs-oauth/contract'

export type VerifySignUpClientInput = {
  transaction_id: z.infer<typeof transactionSchema>['transaction_id']
}
