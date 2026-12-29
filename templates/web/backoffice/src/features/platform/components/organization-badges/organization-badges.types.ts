import type { PlatformOrganization } from '@/~sdk/types/platform-organization'

export type OrganizationKind = PlatformOrganization['kind']

export type OrganizationStatus = PlatformOrganization['status']

export type OrganizationKindBadgeProps = {
  kind: OrganizationKind
}

export type OrganizationStatusBadgeProps = {
  status: OrganizationStatus
}
