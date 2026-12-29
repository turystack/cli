// turystack:file-if notice_preference
import type { SwitchProps } from '@turystack/react-ui'

/** One switch of the person: a subject on a channel. */
export type BaseNotificationPreference<
  Category extends string = string,
  Channel extends string = string,
> = {
  category: Category
  channel: Channel
  enabled: boolean
}

export type NotificationPreferencesCardProps<
  Preference extends BaseNotificationPreference,
> = {
  /** Why the person cannot change them: every switch stays, inert. */
  disabledReason?: SwitchProps['disabledReason']
  /** The app's save of one switch; a rejection puts the switch back and says why. */
  onChangePreference: (preference: Preference) => Promise<unknown>
  /** Every switch, as the API answered them. */
  preferences: readonly Preference[]
}
