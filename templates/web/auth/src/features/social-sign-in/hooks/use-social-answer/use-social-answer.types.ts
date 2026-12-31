// turystack:file-if sign_in_social
// turystack:if open_sign_up
import type { SignInWithProviderBody } from '@/~sdk/session/sign-in-with-provider'
// turystack:end
// turystack:if !open_sign_up && phone_required
import type { AcceptInvitationBody } from '@/~sdk/invitation/accept-invitation'
// turystack:end
// turystack:if !open_sign_up
import type { SignInWithProviderBody } from '@/~sdk/session/sign-in-with-provider'
// turystack:end

// turystack:if open_sign_up
// turystack:if company
export type SocialAnswer = Omit<
  SignInWithProviderBody,
  'sign_up' | 'time_zone' | 'transaction_id'
> & {
// turystack:else
export type SocialAnswer = Omit<
  SignInWithProviderBody,
  'time_zone' | 'transaction_id'
> & {
// turystack:end
// turystack:else
// turystack:if phone_required
// Only an invitation opens an account: the phone goes with it alone.
// turystack:end
export type SocialAnswer = Omit<SignInWithProviderBody, 'transaction_id'> &
// turystack:if phone_required && !sign_up_phone_code
  Pick<AcceptInvitationBody, 'phone'> &
// turystack:end
// turystack:if sign_up_phone_code
  Pick<AcceptInvitationBody, 'phone' | 'phone_code'> &
// turystack:end
  {
// turystack:end
  clientId: string
  invitationToken?: string // the invitation the account accepts, instead of only signing in
// turystack:if company && open_sign_up
  signUp?: boolean // whoever answers came to found an organization, account or not
// turystack:end
  transactionId: string
}
