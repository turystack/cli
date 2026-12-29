import type { RepositoryWith } from '@turystack/nestjs-database'

import type { AUDIT_EVENT_ACTIONS } from '__SCOPE__/database'

// The actions about somebody's place in a team: their facts name the person and the role by id alone.
export const AUDIT_EVENT_MEMBER_ACTIONS = [
  'invitation_revoked',
// turystack:if invite_link
  'invitation_verified',
// turystack:end
  'member_invited',
  'member_joined',
  'member_removed',
  'member_role_changed',
] as const satisfies readonly (typeof AUDIT_EVENT_ACTIONS)[number][]

// What `subject` calls the thing an action touched, as it was named then.
export const AUDIT_EVENT_SUBJECT_NAME_FIELDS = [
  'email',
  'name',
  'person_name',
// turystack:if invite_to_phone
  'phone',
// turystack:end
  'role_name',
] as const

export const AUDIT_EVENT_READ_RELATION = {
  actor_user: {
    columns: {
      name: true,
      user_id: true,
    },
  },
// turystack:if company
  organization: {
    columns: {
      name: true,
      organization_id: true,
    },
  },
// turystack:end
} as const satisfies RepositoryWith<'audit_event'>
