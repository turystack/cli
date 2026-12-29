// turystack:file-if email && !email_proof || phone && !phone_proof
import type { ModalProps } from '@turystack/react-ui'

import type { UserProfile, UserProfileChange } from '@/register.js'

/** The contact of the profile no code proves, and the save of a new one. */
export type UserContactSettingProps = {
  /** The app's audience, whose keys open the person's own actions. */
  audience: string
  // turystack:if phone && !phone_proof
  contact: UserProfile['user']['phone']
  // turystack:else
  contact: UserProfile['user']['email']
  // turystack:end
  onUpdateProfile: (change: UserProfileChange) => Promise<unknown>
}

export type UserContactDialogProps = Pick<ModalProps, 'open'> &
  Omit<UserContactSettingProps, 'audience'> & {
    onDismiss: () => void
    onSaved: () => void
  }
