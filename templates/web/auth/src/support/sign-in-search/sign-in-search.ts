// The sign-in address the authorization server sends: the transaction, the client that asked and the hint it carried; '' when absent.
export type SignInSearch = {
  client_id: string
  login_hint: string
  transaction_id: string
}

function textOf(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

export function readSignInSearch(search: Record<string, unknown>): SignInSearch {
  return {
    client_id: textOf(search.client_id),
    login_hint: textOf(search.login_hint),
    transaction_id: textOf(search.transaction_id),
  }
}
