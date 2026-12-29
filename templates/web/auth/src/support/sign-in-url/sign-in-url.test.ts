import { describe, expect, it, vi } from 'vitest'

import { isSignInPending, signInUrlOf, siteOriginOf } from './sign-in-url'

const unregistered = vi.hoisted(() => ({
  value: false,
}))

vi.mock('__SCOPE__/oauth-clients', async (importOriginal) => {
  const original = await importOriginal<typeof import('__SCOPE__/oauth-clients')>()

  return {
    ...original,
    getClient: (id: string) => (unregistered.value ? undefined : original.getClient(id)),
  }
})

describe('siteOriginOf', () => {
  it('names the origin of a registered site, and none for any other client', () => {
    unregistered.value = false

    expect(siteOriginOf('__PRODUCT_APP__')).toBe(
      'http://__PRODUCT_APP__.__PROJECT__.localhost:1356',
    )
    expect(siteOriginOf('')).toBeUndefined()
    expect(siteOriginOf('constructor')).toBeUndefined()
    expect(siteOriginOf('https://evil.test')).toBeUndefined()
  })
})

describe('isSignInPending', () => {
  it.each([
    ['__PRODUCT_APP__', 'tx_1', true],
    ['__PRODUCT_APP__', '', false],
    ['', 'tx_1', false],
    ['unknown', 'tx_1', false],
  ])('client %o, transaction %o: %o', (clientId, transactionId, pending) => {
    unregistered.value = false

    expect(
      isSignInPending({
        client_id: clientId,
        transaction_id: transactionId,
      }),
    ).toBe(pending)
  })
})

describe('signInUrlOf', () => {
  it("opens the __PRODUCT_APP__ at its callback, at the origin the stage's /config.json names, asking for the hinted sign-in", () => {
    unregistered.value = false

    const url = new URL(signInUrlOf('__PRODUCT_APP__', 'invitation:token_1'))

    expect(url.origin).toBe('http://__PRODUCT_APP__.__PROJECT__.localhost:1356')
    expect(url.pathname).toBe('/callback')
    expect(url.searchParams.get('login_hint')).toBe('invitation:token_1')
  })

  it('opens the __PRODUCT_APP__ at its root, with no hint, when no sign-in is pending', () => {
    unregistered.value = false

    const url = new URL(signInUrlOf('__PRODUCT_APP__'))

    expect(url.origin).toBe('http://__PRODUCT_APP__.__PROJECT__.localhost:1356')
    expect(url.pathname).toBe('/')
    expect(url.searchParams.has('login_hint')).toBe(false)
  })

  it('opens the __PRODUCT_APP__ at its root when the registry holds no __PRODUCT_APP__ client', () => {
    unregistered.value = true

    const url = new URL(signInUrlOf('__PRODUCT_APP__', 'invitation:token_1'))

    expect(url.pathname).toBe('/')
    expect(url.searchParams.get('login_hint')).toBe('invitation:token_1')
  })
  it.each([
    '',
    'https://evil.test',
    'constructor',
  ])('opens the __PRODUCT_APP__ for a client no site of this project holds: %o', (clientId) => {
    unregistered.value = false

    expect(signInUrlOf(clientId)).toBe('http://__PRODUCT_APP__.__PROJECT__.localhost:1356/')
  })

  // turystack:if app_backoffice && company
  it('goes back to the application that asked', () => {
    unregistered.value = false

    expect(signInUrlOf('backoffice')).toBe(
      'http://backoffice.__PROJECT__.localhost:1356/',
    )
  })
  // turystack:end
})
