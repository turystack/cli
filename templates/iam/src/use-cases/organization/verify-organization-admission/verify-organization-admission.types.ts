// turystack:file-if company
import type { IamOrganizationReader } from '@/database.readers.js'
import type { z } from 'zod'

import type { transactionSchema } from '@turystack/nestjs-oauth/contract'

import type { Organization } from '@/entities/organization/index.js'

export type VerifyOrganizationAdmissionInput = Pick<Organization, 'organization_id'> & {
  transaction_id: z.infer<typeof transactionSchema>['transaction_id']
}

export type VerifyOrganizationAdmissionOptions = {
  reader: IamOrganizationReader
}
