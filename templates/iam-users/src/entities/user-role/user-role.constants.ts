import type { RepositoryWith } from '@turystack/nestjs-database'

// The application the product's team signs in to: who leaves the team is signed out of it.
export const TEAM_CLIENT = 'backoffice'

// A member's read: who, their role and its grants, and who else holds it, which the verdicts count.
export const MEMBER_RELATIONS = {
  role: {
    columns: {
      key: true,
      name: true,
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
      user_roles: {
        columns: {
          user_role_id: true,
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
} as const satisfies RepositoryWith<'iam_user_role'>
