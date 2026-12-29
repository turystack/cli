// turystack:if sign_in_password
// Wrong passwords in a row before a password sign-in is locked.
export const SIGN_IN_FAILURE_LIMIT = 5

// How long a locked password sign-in stays refused, the right password included.
export const SIGN_IN_LOCK_MINUTES = 15

// turystack:end
// The zone a person gets when the browser reported none the server knows.
export { DEFAULT_TIME_ZONE } from '__SCOPE__/database'
