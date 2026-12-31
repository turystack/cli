export type RefusalAlertProps = {
  /** The refusal, in the words of its code; none draws nothing. */
  message?: string
  /** Opens a new sign-in, when this one ended. */
// turystack:if company && open_sign_up
  /** Opens an account, when the one that signed in has no access to the application. */
  onSignUp?: () => void
// turystack:end
  onSignInAgain?: () => void
}
