import type { SignInSearch } from '@/support/sign-in-search/sign-in-search'
import { signInUrlOf } from '@/support/sign-in-url/sign-in-url'

const PREFIX = 'invitation:'

// The application an invitation joins.
// turystack:if company
const INVITATION_CLIENTS = {
  customer: '__INVITATION_APP__',
  platform: 'backoffice',
} as const

export type InvitationKind = keyof typeof INVITATION_CLIENTS
// turystack:else
const INVITATION_CLIENT = '__INVITATION_APP__'
// turystack:end

export type InvitationSearch = {
  client_id: string
  token: string
  transaction_id: string
}

export function invitationHint(token: string): string {
  return `${PREFIX}${token}`
}

export function tokenOfHint(hint: string | undefined): string | undefined {
  if (hint === undefined) {
    return undefined
  }

  const namesInvitation = hint.startsWith(PREFIX)

  if (!namesInvitation) {
    return undefined
  }

  const token = hint.slice(PREFIX.length)

  return token === '' ? undefined : token
}

// The invitation a sign-in was started for, from the `login_hint` on the address.
export function invitationOfSearch(
  search: SignInSearch,
): InvitationSearch | undefined {
  const token = tokenOfHint(search.login_hint)

  return token
    ? {
        client_id: search.client_id,
        token,
        transaction_id: search.transaction_id,
      }
    : undefined
}

// turystack:if company
export function continueInvitation(token: string, kind: InvitationKind): void {
  window.location.assign(
    signInUrlOf(INVITATION_CLIENTS[kind], invitationHint(token)),
  )
}
// turystack:else
export function continueInvitation(token: string): void {
  window.location.assign(signInUrlOf(INVITATION_CLIENT, invitationHint(token)))
}
// turystack:end

function textOf(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

export function readInvitationSearch(
  search: Record<string, unknown>,
): InvitationSearch {
  return {
    client_id: textOf(search.client_id),
    token: textOf(search.token),
    transaction_id: textOf(search.transaction_id),
  }
}
