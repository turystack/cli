import { describe, expect, it, vi } from 'vitest'

import { renderHookWithProviders } from '@turystack/react-testing'

import {
  NextActionNotFollowedError,
  nextActionOrigins,
  useCompleteSignIn,
} from './use-complete-sign-in'

const SITE = 'http://__PRODUCT_APP__.__PROJECT__.localhost:1356'
const CALLBACK = `${SITE}/callback`

function completeSignIn() {
  return renderHookWithProviders(() => useCompleteSignIn()).result.current
}

describe('nextActionOrigins', () => {
  it('allows this app and the site of the client that asked', () => {
    expect(nextActionOrigins('__PRODUCT_APP__', 'http://auth.acme.test')).toEqual([
      'http://auth.acme.test',
      SITE,
    ])
  })

  it('allows only this app for a client no site of this project holds', () => {
    expect(nextActionOrigins('unknown', 'http://auth.acme.test')).toEqual([
      'http://auth.acme.test',
    ])
  })
})

describe('useCompleteSignIn', () => {
  it('runs the step, and follows the redirect to the callback of the client that asked', async () => {
    const go = vi.fn()
    const submit = vi.fn(() =>
      Promise.resolve({
        next_action: {
          type: 'redirect',
          url: `${CALLBACK}?code=abc`,
        },
      }),
    )

    await completeSignIn()('__PRODUCT_APP__', submit, go)

    expect(submit).toHaveBeenCalledOnce()
    expect(go).toHaveBeenCalledWith(`${CALLBACK}?code=abc`)
  })

  it('refuses a redirect to an origin that is no site of the client, following nothing', async () => {
    const go = vi.fn()

    await expect(
      completeSignIn()(
        '__PRODUCT_APP__',
        () =>
          Promise.resolve({
            next_action: {
              type: 'redirect',
              url: 'https://evil.test/callback?code=abc',
            },
          }),
        go,
      ),
    ).rejects.toEqual(new NextActionNotFollowedError('refused'))
    expect(go).not.toHaveBeenCalled()
  })

  it('refuses an answer with no next step', async () => {
    const go = vi.fn()

    await expect(
      completeSignIn()('__PRODUCT_APP__', () => Promise.resolve({}), go),
    ).rejects.toBeInstanceOf(NextActionNotFollowedError)
    expect(go).not.toHaveBeenCalled()
  })
})
