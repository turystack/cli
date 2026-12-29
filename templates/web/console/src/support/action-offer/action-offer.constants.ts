/** The record's own state rules the action out: it was done already, its time passed, or the record is of another kind. The action leaves the screen. */
export const STATE_CODES: ReadonlySet<string> = new Set([
  // turystack:if workspaces
  'iam.default_workspace',
  // turystack:end
  'iam.invitation_closed',
  'iam.role_in_use',
  'iam.role_not_editable',
])

/** Someone unlocks it with the record as it is: who may, a limit, another record that is missing. The action stays, inert, with its reason. */
export const EXPLAINED_CODES: ReadonlySet<string> = new Set([
  'iam.last_operator',
  'iam.last_owner',
  'iam.role_above_yours',
  'iam.role_unavailable',
])
