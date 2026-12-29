import type { ActionImpactProps } from '@turystack/react-ui'

export type UserAccountDeletionCardProps = Pick<ActionImpactProps, 'impact'> &
  Required<Pick<ActionImpactProps, 'open'>> & {
  /** The app's audience, whose keys open the person's own actions. */
  audience: string
  /** The deletion, handed to the app, which then takes the person to sign-in; the confirmation shows the refusal it rejects with. */
  onDeleteAccount: () => Promise<unknown>
  /** The confirmation opened or closed, so the app reads the impact only while it is asked. */
  onOpenChange: (open: boolean) => void
}
