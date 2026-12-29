import type { InfiniteDataOutcome } from '@turystack/react-hooks'

import type { UserOtherSessionsRevocation, UserSession } from '@/register.js'

/**
 * The sessions as the app reads them, page after page
 * (`useInfiniteDataOutcome` of `@turystack/react-hooks`, derived where the
 * app reads): the five outcomes of what is loaded, whether a further page
 * exists or is loading, the call that asks for it, and whether asking for
 * it failed — the sessions already shown stay when it does.
 */
export type UserSessionsRead = InfiniteDataOutcome<UserSession> & {
  failedMore: boolean
}

/**
 * The person's sessions as they are read, and the two calls that end them.
 * Each call settles with its request: the confirmation stays pending until
 * then, and shows the refusal it rejects with.
 */
export type UserSessionListProps = {
  /** The app's audience, whose keys open the person's own actions. */
  audience: string
  onRevokeOtherSessions: () => Promise<UserOtherSessionsRevocation>
  onRevokeSession: (sessionId: UserSession['session_id']) => Promise<unknown>
  sessions: UserSessionsRead
}

export type UserSessionDeviceIconProps = {
  device: string | null
}

export type UserSessionItemProps = {
  endReason?: string // why this person cannot end it
  onEnd: (session: UserSession) => void
  session: UserSession
}
