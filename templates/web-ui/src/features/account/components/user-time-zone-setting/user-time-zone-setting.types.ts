import type { SelectSingleProps } from '@turystack/react-ui'

import type { UserTimeZoneOption } from '@/features/account/support/user-time-zone-options/user-time-zone-options.types.js'
import type { UserProfileChange } from '@/register.js'

/**
 * The single select's `value`: the zone the profile holds. The
 * setting owns everything else the select takes. A pick hands the app the
 * change; the select shows it pending until the promise settles.
 */
export type UserTimeZoneSettingProps = Pick<
  SelectSingleProps<UserTimeZoneOption, string>,
  'value'
> & {
  /** The app's audience, whose keys open the person's own actions. */
  audience: string
  onUpdateProfile: (change: UserProfileChange) => Promise<unknown>
}
