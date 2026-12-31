// turystack:file-if sign_in_social
import type { OfferedProviderSetting } from '@/features/social-sign-in/support/social-provider/social-provider'

export type SocialProviderButtonProps = {
  onSelect: (setting: OfferedProviderSetting) => void
  pending: OfferedProviderSetting['provider'] | undefined
// turystack:if sign_in_apple
  reason?: string
// turystack:end
  setting: OfferedProviderSetting
}

export type SocialSignInButtonsProps = {
  clientId: string
  invitationToken?: string // the invitation the account accepts, instead of only signing in
// turystack:if company && open_sign_up && sign_in_apple
  onAccountExisted?: (url: string) => void
// turystack:end
// turystack:if sign_in_apple
  onSignedIn: (url: string) => void
// turystack:end
// turystack:if company && open_sign_up
  signUp?: boolean // on the sign-up: an account with no organization founds one
// turystack:end
  transactionId: string
}
