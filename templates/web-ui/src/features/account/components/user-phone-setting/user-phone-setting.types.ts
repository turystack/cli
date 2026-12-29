// turystack:file-if phone_proof
import type {
  UserPhoneChangeConfirmation,
  UserPhoneChangeRequest,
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
export type UserPhoneSettingProps = {
  /** The app's audience, whose keys open the person's own actions. */
  audience: string
  phone: UserProfile['user']['phone']
  onConfirmPhoneChange: (
    confirmation: UserPhoneChangeConfirmation,
  ) => Promise<unknown>
  onRequestPhoneChange: (
    request: UserPhoneChangeRequest,
  ) => Promise<ApplicationCodeDispatch>
}

export type UserPhoneDialogProps = Pick<ApplicationCodeVerificationProps, 'open'> &
  Pick<
    UserPhoneSettingProps,
    'onConfirmPhoneChange' | 'onRequestPhoneChange'
  > & {
    onDismiss: () => void
  }
