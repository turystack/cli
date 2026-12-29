import type { ActionMenuItem } from '@turystack/react-ui'

import type { Verdict } from '@/~sdk/types/verdict'
import { STATE_CODES } from '@/support/action-offer/action-offer.constants'

export type OfferedAction = ActionMenuItem & {
  /** The record's `can`; without it, no rule of the record blocks the action. */
  verdict?: Verdict
}

/** A code nobody classified stays on screen with its reason, and a refusal with no reason leaves: there is nothing to say. */
export function isActionOffered({ allowed, reason }: Verdict): boolean {
  return allowed || (reason !== null && !STATE_CODES.has(reason))
}

/** The actions of a record without the ones its own state rules out. */
export function offeredActions(actions: OfferedAction[]): ActionMenuItem[] {
  return actions
    .filter(({ verdict }) => verdict === undefined || isActionOffered(verdict))
    .map(({ verdict: _, ...action }) => action)
}
