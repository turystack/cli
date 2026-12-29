// turystack:file-if email_proof
import type {
  UserEmailChangeConfirmation,
  UserEmailChangeRequest,
  UserProfile,
} from '@/register.js'
import type {
  ApplicationCodeDispatch,
  ApplicationCodeVerificationProps,
} from '@/ui/application-code-verification/application-code-verification.types.js'

/**
 * The address the profile holds, and the two calls a change makes — the
 * app's, each settling with its request: the dialog shows them pending and
 * their refusal.
 */
export type UserEmailSettingProps = {
  /** The app's audience, whose keys open the person's own actions. */
  audience: string
  email: UserProfile['user']['email']
  onConfirmEmailChange: (
    confirmation: UserEmailChangeConfirmation,
  ) => Promise<unknown>
  onRequestEmailChange: (
    request: UserEmailChangeRequest,
  ) => Promise<ApplicationCodeDispatch>
}

export type UserEmailDialogProps = Pick<ApplicationCodeVerificationProps, 'open'> &
  Pick<
    UserEmailSettingProps,
    'onConfirmEmailChange' | 'onRequestEmailChange'
  > & {
    onDismiss: () => void
  }
