// turystack:file-if sign_in_social && sign_in_redirect
import type { PendingSignIn } from '@/support/social-credential/social-credential'

export type SocialSignInCallbackProps = {
  onReturn: (signIn: PendingSignIn | undefined) => void
  onSignedIn: (url: string) => void
// turystack:if company && sign_up_form
  onSignUp: (signIn: PendingSignIn | undefined) => void
// turystack:end
}
