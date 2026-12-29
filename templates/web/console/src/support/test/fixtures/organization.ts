// turystack:if content_inputs
import { everyLanguage } from '__SCOPE__/web-ui'
// turystack:end
import type { Invitation } from '@/~sdk/types/invitation'
import type { Member } from '@/~sdk/types/member'
// turystack:if localized_content
import type { RoleDetail } from '@/~sdk/types/role-detail'
// turystack:else
import type { Role } from '@/~sdk/types/role'
// turystack:end
// turystack:if workspaces
import type { Workspace } from '@/~sdk/types/workspace'
// turystack:end

const OPEN = {
  allowed: true,
  reason: null,
}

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

export function makeMember(overrides: Partial<Member> = {}): Member {
  return {
    can: {
      change_role: OPEN,
      delete: OPEN,
    },
    created_at: '2026-09-01T14:25:40.000Z',
    membership_id: 'mbr_00UTbSh8c02zGukyWpYAXf5E',
    role: {
      key: 'member',
      name: 'Member',
      role_id: 'rol_00UTbRpot02sfVDyugrZeHey',
    },
    status: 'active',
    user: {
      // turystack:if email_required
      email: 'caio@acme.test',
      // turystack:end
      name: 'Caio Lima',
      // turystack:if !email_required
      phone: '+5511944443333',
      // turystack:end
      user_id: 'usr_00UTbTIRf02yxSB9VmwRDAoq',
    },
    // turystack:if workspaces
    workspace: null,
    // turystack:end
    ...overrides,
  }
}

export function makeInvitation(
  overrides: Partial<Invitation> = {},
): Invitation {
  return {
    can: {
      resend: OPEN,
      revoke: OPEN,
    },
    created_at: '2026-09-01T14:20:02.000Z',
    __INVITED_CONTACT__: '__INVITED_VALUE__',
// turystack:if invite_to_email && invite_to_phone
    phone: null,
// turystack:end
    expires_at: '2026-09-08T14:20:02.000Z',
    invitation_id: 'ivt_00UTbTTDU02sfpk6uHV95NzM',
    role: {
      key: 'member',
      name: 'Member',
      role_id: 'rol_00UTbRpot02sfVDyugrZeHey',
    },
    status: 'pending',
    // turystack:if workspaces
    workspace: null,
    // turystack:end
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
      delete: OPEN,
      update: OPEN,
    },
    description: 'Answers customers and reads the bookings.',
    key: 'support',
    kind: 'organization',
    name: 'Support',
    permissions: [
      'console:member.read',
    ],
    role_id: 'rol_00UTbRs5p02uEFy1uVYxgJBg',
    // turystack:if content_translation
    reference: {
      description: 'Answers customers and reads the bookings.',
      name: 'Support',
    },
    // turystack:end
    // turystack:if content_inputs
    texts: {
      description: everyLanguage('Answers customers and reads the bookings.'),
      name: everyLanguage('Support'),
    },
    // turystack:end
    ...overrides,
  }
}

// turystack:if workspaces
export function makeWorkspace(overrides: Partial<Workspace> = {}): Workspace {
  return {
    can: {
      delete: OPEN,
    },
    is_default: false,
    name: 'Finance',
    slug: 'finance',
    workspace_id: 'wks_00UTbSUAG02x9PFtylfv9KaG',
    ...overrides,
  }
}

// turystack:end
/** A verdict that says no, with the catalogue code the API gives. */
export function refused(reason: string) {
  return {
    allowed: false,
    reason,
  }
}
