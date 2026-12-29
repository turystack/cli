import type { RepositoryWith } from '@turystack/nestjs-database'

// How long an invitation can be accepted after it is sent or resent.
export const INVITATION_TIME_TO_LIVE_DAYS = 7

// The auth application's route that opens an invitation.
export const INVITATION_PATH = 'invitation'

// turystack:if workspaces
// What a read of an invitation loads in its statement: the role and workspace the console shows.
// turystack:else
// What a read of an invitation loads in its statement: the role the console shows.
// turystack:end
export const INVITATION_RELATIONS = {
  role: {
    columns: {
      deleted_at: true,
      key: true,
      name: true,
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
// turystack:if workspaces
  workspace: {
    columns: {
      name: true,
      workspace_id: true,
    },
  },
// turystack:end
} as const satisfies RepositoryWith<'iam_invitation'>
