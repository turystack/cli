import { describe, expect, it, vi } from 'vitest'

import {
  continueInvitation,
  invitationHint,
  invitationOfSearch,
  readInvitationSearch,
  tokenOfHint,
} from './invitation-hint'

describe('the invitation hint', () => {
  it('carries the token there and back', () => {
    expect(tokenOfHint(invitationHint('k3Jf9xQ2'))).toBe('k3Jf9xQ2')
  })

  it('names no invitation when it is another hint, or empty', () => {
    expect(tokenOfHint(undefined)).toBeUndefined()
    expect(tokenOfHint('ana@acme.test')).toBeUndefined()
    expect(tokenOfHint('invitation:')).toBeUndefined()
  })
})

describe('invitationOfSearch', () => {
  it('reads the invitation the sign-in was started for, from the hint on the address', () => {
    expect(
      invitationOfSearch({
        client_id: '__INVITATION_APP__',
        login_hint: 'invitation:k3Jf9xQ2',
        transaction_id: 'tx_1',
      }),
    ).toEqual({
      client_id: '__INVITATION_APP__',
      token: 'k3Jf9xQ2',
      transaction_id: 'tx_1',
    })
  })

  it.each([
    '',
    'ana@acme.test',
    'invitation:',
  ])('names none for a sign-in started with no invitation: %o', (hint) => {
    expect(
      invitationOfSearch({
        client_id: '__INVITATION_APP__',
        login_hint: hint,
        transaction_id: 'tx_1',
      }),
    ).toBeUndefined()
  })
})

describe('continueInvitation', () => {
  it("opens the application an invitation joins, asking for this invitation", () => {
    const assign = vi.fn()

    vi.stubGlobal('location', {
      ...window.location,
      assign,
    })

// turystack:if company
    continueInvitation('k3Jf9xQ2', 'customer')
// turystack:else
    continueInvitation('k3Jf9xQ2')
// turystack:end

    const target = new URL(String(assign.mock.calls[0]?.[0]))

    expect(target.origin).toBe('http://__INVITATION_APP__.__PROJECT__.localhost:1356')
    expect(target.pathname).toBe('/callback')
    expect(target.searchParams.get('login_hint')).toBe('invitation:k3Jf9xQ2')
  })
// turystack:if company

  it('opens the backoffice for an invitation to the platform team', () => {
    const assign = vi.fn()

    vi.stubGlobal('location', {
      ...window.location,
      assign,
    })

    continueInvitation('k3Jf9xQ2', 'platform')

    expect(new URL(String(assign.mock.calls[0]?.[0])).origin).toBe(
      'http://backoffice.__PROJECT__.localhost:1356',
    )
  })
// turystack:end
})

describe('readInvitationSearch', () => {
  it('reads the client, the token and the authorization, as text', () => {
    expect(
      readInvitationSearch({
        client_id: '__INVITATION_APP__',
        token: 'k3Jf9xQ2',
        transaction_id: 'tx_1',
      }),
    ).toEqual({
      client_id: '__INVITATION_APP__',
      token: 'k3Jf9xQ2',
      transaction_id: 'tx_1',
    })
  })

  it('reads nothing it cannot trust', () => {
    expect(
      readInvitationSearch({
        token: 42,
      }),
    ).toEqual({
      client_id: '',
      token: '',
      transaction_id: '',
    })
  })
})
