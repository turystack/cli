// turystack:file-if company
import type { IamOrganizationReader } from '@/database.readers.js'
import type { Organization } from '@/entities/organization/index.js'

export type UpdateOrganizationInput = {
  name?: Organization['name']
  organization_id: Organization['organization_id']
  slug?: Organization['slug']
// turystack:if workspaces
  workspace_mode?: Organization['workspace_mode']
// turystack:end
}

export type UpdateOrganizationOptions = {
  reader: IamOrganizationReader
}
