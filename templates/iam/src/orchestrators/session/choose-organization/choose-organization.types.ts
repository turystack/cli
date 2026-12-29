// turystack:file-if company
import type { z } from 'zod'

import type { transactionSchema } from '@turystack/nestjs-oauth/contract'

import type { Organization } from '@/entities/organization/index.js'

export type ChooseOrganizationOrchestratorInput = Pick<Organization, 'organization_id'> & {
  transaction_id: z.infer<typeof transactionSchema>['transaction_id']
}
