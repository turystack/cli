// turystack:file-if audit
/** Every action the history shows, each with its words under `audit.actions`. */
export const HISTORY_ACTIONS = [
  // turystack:if email_proof
  'email_changed',
  // turystack:end
  // turystack:if email_verification || contact_claim && email_proof
  'email_verified',
  // turystack:end
  'invitation_revoked',
  // turystack:if invite_link
  'invitation_verified',
  // turystack:end
  'member_invited',
  'member_joined',
  'member_removed',
  'member_role_changed',
  // turystack:if company
  'organization_created',
  'organization_deleted',
  'organization_reinstated',
  'organization_suspended',
  'organization_updated',
  // turystack:end
  // turystack:if sign_in_password
  'password_changed',
  // turystack:end
  // turystack:if phone_proof
  'phone_changed',
  // turystack:end
  // turystack:if contact_claim && phone_proof
  'phone_verified',
  // turystack:end
  'role_created',
  'role_deleted',
  'role_updated',
  'session_created',
  'session_revoked',
  // turystack:if company
  'session_scope_changed',
  // turystack:end
  'user_created',
  'user_deleted',
  // turystack:if sign_in_social
  'user_social_identity_linked',
  'user_social_identity_unlinked',
  // turystack:end
  'user_updated',
  'verification_code_requested',
  // turystack:if workspaces
  'workspace_created',
  'workspace_deleted',
  'workspace_updated',
  // turystack:end
] as const

// turystack:if company
/** The organization's alone: what a person does to their own account is never in its history. */
export const ORGANIZATION_HISTORY_ACTIONS = [
  'invitation_revoked',
  // turystack:if invite_link
  'invitation_verified',
  // turystack:end
  'member_invited',
  'member_joined',
  'member_removed',
  'member_role_changed',
  // turystack:if company
  'organization_created',
  'organization_deleted',
  'organization_reinstated',
  'organization_suspended',
  'organization_updated',
  // turystack:end
  'role_created',
  'role_deleted',
  'role_updated',
  // turystack:if workspaces
  'workspace_created',
  'workspace_deleted',
  'workspace_updated',
  // turystack:end
] as const satisfies readonly (typeof HISTORY_ACTIONS)[number][]

// turystack:end
export const HISTORY_CLIENTS = [
  'backoffice',
  // turystack:if company
  'console',
  // turystack:else
  'customer',
  // turystack:end
] as const

// turystack:if company
export const HISTORY_VALUES = [
  'active',
  // turystack:if workspaces
  'multi',
  'single',
  // turystack:end
  'suspended',
] as const

// turystack:end
export const HISTORY_FIELDS = [
  // turystack:if company
  'status',
  // turystack:end
  'name',
  'avatar_url',
  // turystack:if company
  'slug',
  // turystack:end
  // turystack:if workspaces
  'workspace_mode',
  // turystack:end
  'description',
  'role_id',
  'permissions',
  // turystack:if email
  'email',
  // turystack:end
  // turystack:if phone
  'phone',
  // turystack:end
  'locale',
  'time_zone',
] as const

// Counted from this moment, in the API's own grammar: a link keeps meaning "the last days".
export const HISTORY_PERIODS = {
  day: '>=now-1d',
  month: '>=now-30d',
  quarter: '>=now-90d',
  week: '>=now-7d',
}

export const HISTORY_PERIOD_ORDER = [
  'day',
  'week',
  'month',
  'quarter',
] as const satisfies readonly (keyof typeof HISTORY_PERIODS)[]
