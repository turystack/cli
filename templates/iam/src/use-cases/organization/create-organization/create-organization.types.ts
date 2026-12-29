// turystack:file-if company
import type { IamOrganizationReader } from '@/database.readers.js'
import type { Organization } from '@/entities/organization/index.js'

export type CreateOrganizationInput = Pick<Organization, 'name'> & {
  // A slug of the caller's — a test tenant's reserved one — or the first free one the name gives.
  slug?: Organization['slug']
}

export type CreateOrganizationOptions = {
  reader: IamOrganizationReader
}
