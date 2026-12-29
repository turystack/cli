// turystack:file-if company
import type { IamMembershipReader } from '@/database.readers.js'
import type {
  Organization,
  OrganizationKind,
  OrganizationListQuery,
  OwnOrganizationListQuery,
} from '@/entities/organization/index.js'
import type { User } from '@/entities/user/index.js'

// The organizations a person may act for through one client.
export type ListOwnOrganizationsInput = {
  current_organization_id?: Organization['organization_id'] | null
  kind: OrganizationKind | null
  member_id: User['user_id']
  query: OwnOrganizationListQuery
}

// Every organization of the platform, for its operators.
export type ListPlatformOrganizationsInput = {
  query: OrganizationListQuery
}

export type ListOrganizationsInput =
  | ListOwnOrganizationsInput
  | ListPlatformOrganizationsInput

export type ListOrganizationsOptions = {
  reader: IamMembershipReader
}
