/** Postgres' SQLSTATE for a broken foreign key. */
const FOREIGN_KEY_VIOLATION = '23503'

/**
 * Whether a write named a row that is gone, on the error Postgres raised or on
 * any error wrapped around it.
 */
export function violatesForeignKey(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false
  }

  const isViolation = 'code' in error && error.code === FOREIGN_KEY_VIOLATION

  return isViolation || violatesForeignKey(error.cause)
}
