// turystack:file-if company
import type { IamOrganizationReader } from '@/database.readers.js'
import type { Organization } from '@/entities/organization/index.js'

export type GetOrganizationInput =
  | {
      organization_id: Organization['organization_id']
    }
  | {
      slug: Organization['slug']
    }

export type GetOrganizationOptions = {
  reader: IamOrganizationReader
}
