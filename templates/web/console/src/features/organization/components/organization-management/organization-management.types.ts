import type { Profile } from '@/~sdk/types/profile'

export type OrganizationManagementProps = {
  organization: Pick<
    NonNullable<Profile['organization']>,
    // turystack:if workspaces
    'name' | 'organization_id' | 'slug' | 'workspace_mode'
    // turystack:else
    'name' | 'organization_id' | 'slug'
    // turystack:end
  >
}
