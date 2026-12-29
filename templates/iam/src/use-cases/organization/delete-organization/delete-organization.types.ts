// turystack:file-if company
import type { IamOrganizationReader } from '@/database.readers.js'
import type { Organization } from '@/entities/organization/index.js'

export type DeleteOrganizationInput = Pick<
  Organization,
  'organization_id'
>

export type DeleteOrganizationOptions = {
  reader: IamOrganizationReader
}
