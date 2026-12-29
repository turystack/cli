// turystack:file-if company
import type { RepositoryWith } from '@turystack/nestjs-database'

// A member's read: who, their role and its grants, where, and the owners the verdicts count.
export const MEMBER_RELATIONS = {
  organization: {
    columns: {
      organization_id: true,
    },
    with: {
      memberships: {
        columns: {
          status: true,
// turystack:if workspaces
          workspace_id: true,
// turystack:end
        },
        with: {
          role: {
            columns: {
              key: true,
              organization_id: true,
            },
          },
        },
      },
    },
  },
  role: {
    columns: {
      key: true,
      name: true,
      organization_id: true,
      role_id: true,
    },
    with: {
      role_permissions: {
        with: {
          permission: {
            columns: {
              key: true,
            },
          },
        },
      },
    },
  },
  user: {
    columns: {
// turystack:if email_required
      email: true,
// turystack:end
      name: true,
// turystack:if !email_required
      phone: true,
// turystack:end
      user_id: true,
    },
  },
// turystack:if workspaces
  workspace: {
    columns: {
      name: true,
      workspace_id: true,
    },
  },
// turystack:end
} as const satisfies RepositoryWith<'iam_membership'>
