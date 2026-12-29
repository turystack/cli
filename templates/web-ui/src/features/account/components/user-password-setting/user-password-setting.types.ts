// turystack:file-if sign_in_password
import type { ModalProps } from '@turystack/react-ui'

import type { UserPasswordChange } from '@/register.js'

export type UserPasswordSettingProps = {
  /** The app's audience, whose keys open the person's own actions. */
  audience: string
  /** Whether the account has a password, as the profile says. */
  hasPassword: boolean
  /** The change, handed to the app; the dialog stays pending until it settles. */
  onChangePassword: (change: UserPasswordChange) => Promise<unknown>
}

export type UserPasswordDialogProps = Pick<ModalProps, 'open'> &
  Pick<UserPasswordSettingProps, 'hasPassword' | 'onChangePassword'> & {
    onDismiss: () => void
    onSaved: () => void
  }
