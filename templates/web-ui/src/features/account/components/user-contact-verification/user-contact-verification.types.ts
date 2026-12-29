// turystack:file-if email_verification
import type {
  UserContactChannel,
  UserContactCodeCheck,
  UserContactCodeRequest,
  UserProfile,
} from '@/register.js'
import type { ApplicationCodeDispatch } from '@/ui/application-code-verification/application-code-verification.types.js'

/** One contact of the profile, and whether it is verified. */
export type UserContact = {
  channel: UserContactChannel
  target: UserProfile['user']['email'] | UserProfile['user']['phone']
  verified: UserProfile['user']['email_verified']
}

/**
 * The profile, and the two calls a verification makes — the app's, each
 * settling with its request: the dialog shows them pending and their refusal.
 */
export type UserContactVerificationProps = {
  /** The app's audience, whose keys open the person's own actions. */
  audience: string
  onSendVerificationCode: (
    request: UserContactCodeRequest,
  ) => Promise<ApplicationCodeDispatch>
  onVerifyContact: (check: UserContactCodeCheck) => Promise<unknown>
  profile: UserProfile
}

export type UserContactRowProps = Pick<
  UserContactVerificationProps,
  'audience'
> & {
  contact: UserContact
  onVerify: (contact: UserContact) => void
}

export type UserContactAddressCardProps = Pick<UserContactRowProps, 'contact'>
