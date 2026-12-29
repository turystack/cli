// turystack:file-if sign_in_social && !sign_in_password && !sign_in_code
import type { SocialSignInButtonsProps } from '@/features/social-sign-in/components/social-sign-in-buttons/social-sign-in-buttons.types'

export type UserProviderSignInProps = Omit<
  SocialSignInButtonsProps,
  'invitationToken'
>
