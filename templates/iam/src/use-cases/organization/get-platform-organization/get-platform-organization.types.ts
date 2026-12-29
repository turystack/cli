// turystack:file-if company
import type { IamOrganizationReader } from '@/database.readers.js'
import type { Organization } from '@/entities/organization/index.js'

export type GetPlatformOrganizationInput = Pick<Organization, 'organization_id'>

export type GetPlatformOrganizationOptions = {
  reader: IamOrganizationReader
}
