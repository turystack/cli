// turystack:file-if customer_by_team
import type { ReaderOf } from '@turystack/nestjs-context'

import type { Actor } from '@/support/iam.authority.js'

import type { CreateCustomerUserInput } from '@/use-cases/user/create-customer-user/index.js'

export type CreateCustomerOrchestratorInput = Omit<
  CreateCustomerUserInput,
  'locale'
> & {
  actor: Actor
}

export type CreateCustomerOrchestratorOptions = {
  reader: ReaderOf<'operator' | 'person' | 'system'>
}
