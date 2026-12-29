import type { GeneratedFiles } from '../../../workspace/fs.js'
import type { Features } from '../questions/features.js'
import { hasHistory } from './audit-copy.js'
import { hasNotices } from './notification-copy.js'

// turystack-proof:pattern-data — this file emits an app's source as text.

/** The permissions of every section and action of each page, by its address. */
export type PagePermissions = Record<string, readonly string[]>

export const PAGE_PERMISSIONS_FILE =
  'src/support/page-permissions/page-permissions.constants.ts'

const INVITATIONS = [
  'member.invite',
  'invitation.resend',
  'invitation.revoke',
]

const MEMBERS = [
  'member.read',
  'member.change_role',
  'member.remove',
  ...INVITATIONS,
]

const ROLES = [
  'role.read',
  'role.create',
  'role.update',
  'role.delete',
]

const USER_PAGE = [
  'user.read',
]

/** The management pages of each audience, as `templates/web` writes their routes. */
function managementPagesOf(
  audience: string,
  features: Features,
): PagePermissions {
  if (audience === 'console') {
    return {
      '/settings/members': MEMBERS,
      '/settings/roles': ROLES,
    }
  }

  if (audience !== 'backoffice') {
    return {}
  }

  if (!features.has('company')) {
    return {
      '/roles': ROLES,
      '/team': MEMBERS,
      '/users': [
        ...USER_PAGE,
        ...(features.has('customer_by_team')
          ? [
              'user.create',
            ]
          : []),
      ],
      '/users/$userId': USER_PAGE,
    }
  }

  return {
    '/customers': [
      ...USER_PAGE,
      ...ROLES,
    ],
    '/customers/$userId': USER_PAGE,
    '/organizations': [
      'organization.read',
      ...(features.has('company_invite_only')
        ? [
            'organization.create',
            'organization_invitation.create',
            'organization_invitation.resend',
            'organization_invitation.revoke',
          ]
        : []),
      'organization.suspend',
      'organization.reinstate',
    ],
    '/team': [
      ...MEMBERS,
      ...ROLES,
    ],
    '/team/$userId': USER_PAGE,
  }
}

/**
 * The pages of an app that ask for a permission. A page is offered to whoever
 * holds one of its list, so the list is whole: the menu and the shell read it.
 * An audience added later has the home alone, which asks for none.
 */
export function pagePermissionsOf(
  audience: string,
  features: Features,
): PagePermissions {
  const pages: PagePermissions = {
    ...managementPagesOf(audience, features),
    ...(hasHistory(audience, features)
      ? {
          '/history': [
            'audit.read',
          ],
        }
      : {}),
    ...(hasNotices(audience, features) && features.has('notice_in_app')
      ? {
          '/notifications': [
            'notification.read',
            'notification.mark_read',
            'notification.mark_unread',
            'notification.mark_all_read',
          ],
        }
      : {}),
  }

  return Object.fromEntries(
    Object.entries(pages)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([address, permissions]) => [
        address,
        permissions.map((permission) => `${audience}:${permission}`),
      ]),
  )
}

/** The list of an app's pages, or nothing where no page asks for a permission. */
export function generatePagePermissionsFiles(
  audience: string,
  features: Features,
): GeneratedFiles {
  const pages = Object.entries(pagePermissionsOf(audience, features))

  if (pages.length === 0) {
    return {}
  }

  const entries = pages
    .map(
      ([address, permissions]) => `  '${address}': [
${permissions.map((permission) => `    '${permission}',`).join('\n')}
  ],`,
    )
    .join('\n')

  return {
    [PAGE_PERMISSIONS_FILE]: `import type { PermissionId } from '@turystack/react-ui'

/** Each page with the permission of every section and action it shows: who holds one of them sees the page. */
export const PAGE_PERMISSIONS = {
${entries}
} as const satisfies Record<string, readonly PermissionId[]>
`,
  }
}
