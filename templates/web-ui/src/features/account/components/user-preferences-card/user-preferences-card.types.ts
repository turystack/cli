import type { ReactNode } from 'react'

import type { UserProfile, UserProfileChange } from '@/register.js'

export type UserPreferencesCardProps = {
  /** The app's audience, whose keys open the person's own actions. */
  audience: string
  /** The language field, where the repository has more than one; none otherwise. */
  language?: ReactNode
  /** A save of the card's settings, handed to the app; it settles with the save. */
  onUpdateProfile: (change: UserProfileChange) => Promise<unknown>
  profile: UserProfile
}
