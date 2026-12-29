import type { ModalProps } from '@turystack/react-ui'

import type { UserProfile, UserProfileChange } from '@/register.js'

/**
 * The name the profile holds, and the save of a new one: the dialog shows
 * the save pending until its promise settles, and the refusal it rejects
 * with.
 */
export type UserNameSettingProps = {
  /** The app's audience, whose keys open the person's own actions. */
  audience: string
  profileName: UserProfile['user']['name']
  onUpdateProfile: (change: UserProfileChange) => Promise<unknown>
}

export type UserNameDialogProps = Pick<ModalProps, 'open'> &
  Omit<UserNameSettingProps, 'audience'> & {
    onDismiss: () => void
    onSaved: () => void
  }
