export type RefusalAlertProps = {
  /** The refusal, in the words of its code; none draws nothing. */
  message?: string
  /** Opens a new sign-in, when this one ended. */
  onSignInAgain?: () => void
}
