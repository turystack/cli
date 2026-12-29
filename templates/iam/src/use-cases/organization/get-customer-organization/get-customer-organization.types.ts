// turystack:file-if company_invite_only
import type { IamOrganizationReader } from '@/database.readers.js'
import type { Organization } from '@/entities/organization/index.js'

export type GetCustomerOrganizationInput = Pick<Organization, 'organization_id'>

export type GetCustomerOrganizationOptions = {
  lock?: 'update'
  reader: IamOrganizationReader
}
