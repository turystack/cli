export type SignInOrigin = {
  /** The client that asked for the sign-in: where a new one starts. */
  clientId: string
  /** What the new sign-in is started for, such as an invitation. */
  loginHint?: string
}
