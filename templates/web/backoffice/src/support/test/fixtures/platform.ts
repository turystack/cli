// turystack:if content_inputs
import { everyLanguage } from '__SCOPE__/web-ui'
// turystack:end
import type { ListPermissionsData } from '@/~sdk/permission/list-permissions'
import type { Member } from '@/~sdk/types/member'
import type { PlatformOrganization } from '@/~sdk/types/platform-organization'
// turystack:if localized_content
import type { PlatformRoleDetail } from '@/~sdk/types/platform-role-detail'
// turystack:else
import type { PlatformRole } from '@/~sdk/types/platform-role'
// turystack:end
import type { PlatformUser } from '@/~sdk/types/platform-user'
import type { PlatformUserListItem } from '@/~sdk/types/platform-user-list-item'
import type { ListUserMembershipsData } from '@/~sdk/user/list-user-memberships'

type OrganizationMember = Member

type User = PlatformUser

type UserMembership = ListUserMembershipsData['data'][number]

type ListedUser = PlatformUserListItem

type ListedMembership = ListedUser['memberships'][number]

// turystack:if localized_content
type RoleDetail = PlatformRoleDetail
// turystack:else
type Role = PlatformRole
// turystack:end

type Permission = ListPermissionsData['data'][number]

/** A page of a list, as the API answers one. */
export function pageOf<T>(data: T[]) {
  return {
    data,
    meta: {
      limit: 10,
      mode: 'page' as const,
      page: 1,
      total_items: data.length,
      total_pages: data.length === 0 ? 0 : 1,
    },
  }
}

export function makeOrganization(
  overrides: Partial<PlatformOrganization> = {},
): PlatformOrganization {
  const allowed = {
    allowed: true,
    reason: null,
  }
  const suspended = overrides.status === 'suspended'

  return {
    can: {
      reinstate: suspended
        ? allowed
        : {
            allowed: false,
            reason: 'iam.organization_not_suspended',
          },
      suspend: suspended
        ? {
            allowed: false,
            reason: 'iam.organization_already_suspended',
          }
        : allowed,
    },
    created_at: '2026-08-12T10:00:00.000Z',
    kind: 'customer',
    name: 'Ribeiro Turismo',
    organization_id: 'org_00UTbS6uO030GzsnP45TGzmy',
    slug: 'ribeiro-turismo',
    status: 'active',
    // turystack:if workspaces
    workspace_mode: 'multi',
    // turystack:end
    ...overrides,
  }
}

export function makeOrganizationMember(
  overrides: Partial<OrganizationMember> = {},
): OrganizationMember {
  return {
    can: {
      change_role: {
        allowed: true,
        reason: null,
      },
      delete: {
        allowed: true,
        reason: null,
      },
    },
    created_at: '2026-09-01T14:25:40.000Z',
    membership_id: 'mbr_00UTbSh8c02zGukyWpYAXf5E',
    role: {
      key: 'owner',
      name: 'Owner',
      role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
    },
    status: 'active',
    user: {
      // turystack:if email_required
      email: 'ana@acme.test',
      // turystack:end
      name: 'Ana Ribeiro',
      // turystack:if !email_required
      phone: '+5511998877665',
      // turystack:end
      user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
    },
    // turystack:if workspaces
    workspace: null,
    // turystack:end
    ...overrides,
  }
}

export function makeUser(overrides: Partial<User> = {}): User {
  return {
    created_at: '2026-09-01T14:20:02.000Z',
    // turystack:if email
    email: 'ana@acme.test',
    email_verified: true,
    // turystack:end
    last_signed_in_at: '2026-09-07T09:41:33.000Z',
    locale: 'pt-br',
    name: 'Ana Ribeiro',
    // turystack:if phone_required
    phone: '+5511998877665',
    phone_verified: true,
    // turystack:else
    // turystack:if phone
    phone: null,
    phone_verified: false,
    // turystack:end
    // turystack:end
    user_id: 'usr_00UTbTGAj02vptbQdLyYx7M8',
    ...overrides,
  }
}

export function makeUserMembership(
  overrides: Partial<UserMembership> = {},
): UserMembership {
  return {
    created_at: '2026-08-12T10:00:00.000Z',
    membership_id: 'mbr_00UTbSdqC02wF1qAH06PRpRo',
    organization: {
      kind: 'customer',
      name: 'Ribeiro Turismo',
      organization_id: 'org_00UTbS6uO030GzsnP45TGzmy',
      slug: 'ribeiro-turismo',
    },
    role: {
      key: 'owner',
      name: 'Owner',
      role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
    },
    status: 'active',
    // turystack:if workspaces
    workspace: null,
    // turystack:end
    ...overrides,
  }
}

export function makeListedMembership(
  overrides: {
    membership_id?: string
    name?: string
    organization_id?: string
    role?: ListedMembership['role']
  } = {},
): ListedMembership {
  return {
    membership_id: overrides.membership_id ?? 'mbr_00UTbSdqC02wF1qAH06PRpRo',
    organization: {
      kind: 'customer',
      name: overrides.name ?? 'Ribeiro Turismo',
      organization_id:
        overrides.organization_id ?? 'org_00UTbS6uO030GzsnP45TGzmy',
    },
    role: overrides.role ?? {
      key: 'owner',
      name: 'Owner',
      role_id: 'rol_00UTbRnXx02ycDK28bqmNXUm',
    },
  }
}

export function makeListedUser(
  overrides: Partial<ListedUser> = {},
): ListedUser {
  return {
    ...makeUser(),
    memberships: [
      makeListedMembership(),
    ],
    ...overrides,
  }
}

// turystack:if localized_content
export function makeRole(overrides: Partial<RoleDetail> = {}): RoleDetail {
// turystack:else
export function makeRole(overrides: Partial<Role> = {}): Role {
// turystack:end
  return {
    can: {
      delete: {
        allowed: true,
        reason: null,
      },
      update: {
        allowed: true,
        reason: null,
      },
    },
    description: 'Answers customers and reads the bookings.',
    key: 'atendimento',
    kind: 'environment',
    name: 'Atendimento',
    organization: null,
    permissions: [
      'console:member.read',
    ],
    role_id: 'rol_00UTbRs5p02uEFy1uVYxgJBg',
    // turystack:if content_translation
    reference: {
      description: 'Answers customers and reads the bookings.',
      name: 'Atendimento',
    },
    // turystack:end
    // turystack:if content_inputs
    texts: {
      description: everyLanguage('Answers customers and reads the bookings.'),
      name: everyLanguage('Atendimento'),
    },
    // turystack:end
    ...overrides,
  }
}

export function makePermission(
  overrides: Partial<Permission> = {},
): Permission {
  return {
    audience: 'console',
    description: 'Read the members of the organization.',
    group: 'member',
    is_always_granted: false,
    key: 'console:member.read',
    title: 'View members',
    ...overrides,
  }
}
