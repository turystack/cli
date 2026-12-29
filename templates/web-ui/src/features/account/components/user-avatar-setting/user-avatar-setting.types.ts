import type { UserAvatarUpload } from '@/features/account/hooks/use-user-avatar-file/use-user-avatar-file.types.js'
import type { UserProfile, UserProfileChange } from '@/register.js'

/** The photo the profile holds, how the app sends another, and the save of the change. */
export type UserAvatarSettingProps = {
  /** The app's audience, whose keys open the person's own actions. */
  audience: string
  onUpdateProfile: (change: UserProfileChange) => Promise<unknown>
  upload: UserAvatarUpload
  user: Pick<UserProfile['user'], 'avatar_url' | 'name'>
}

export type UserAvatarDialogProps = Pick<
  UserAvatarSettingProps,
  'onUpdateProfile' | 'upload'
> & {
  initials: string
  onDismiss: () => void
  onSaved: () => void
}
