// turystack:file-if company
import type { IamOrganizationReader } from '@/database.readers.js'
import type { Organization } from '@/entities/organization/index.js'

export type ReinstateOrganizationInput = Pick<Organization, 'organization_id'>

export type ReinstateOrganizationOptions = {
  reader: IamOrganizationReader
}
