import type { OwnOrganization } from '@/~sdk/types/own-organization'

// turystack:if workspaces
// What a row of the switcher stands for.
export type OrganizationSwitcherKind = 'organization' | 'whole' | 'workspace'

// One row of the switcher: an organization, a workspace, or the whole organization.
export type OrganizationSwitcherOption = {
  // An organization's @address, or the organization a workspace belongs to.
  description: OwnOrganization['name'] | OwnOrganization['slug']
  id: OwnOrganization['organization_id']
  kind: OrganizationSwitcherKind
  name: OwnOrganization['name']
}
// turystack:else
// One row of the switcher: an organization, under its @address.
export type OrganizationSwitcherOption = {
  description: OwnOrganization['slug']
  id: OwnOrganization['organization_id']
  name: OwnOrganization['name']
}
// turystack:end
