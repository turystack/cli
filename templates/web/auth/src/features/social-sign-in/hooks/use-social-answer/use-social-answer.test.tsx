// turystack:file-if sign_in_social
import { act } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderHookWithProviders } from '@turystack/react-testing'

import { answerWith } from '__SCOPE__/web-ui/testing'
import { acceptInvitation } from '@/~sdk/invitation/accept-invitation'
import { signInWithProvider } from '@/~sdk/session/sign-in-with-provider'

import { useSocialAnswer } from './use-social-answer'

const signIn = vi.fn()
const accept = vi.fn()

answerWith(signInWithProvider, signIn)
answerWith(acceptInvitation, accept)

const CALLBACK = 'http://__PRODUCT_APP__.__PROJECT__.localhost:1356/callback?code=abc'
const NEXT = {
  next_action: {
    type: 'redirect',
    url: CALLBACK,
  },
}

describe('useSocialAnswer', () => {
  it('signs in inside the transaction, and hands the redirect up', async () => {
    signIn.mockResolvedValue(NEXT)

    const onSignedIn = vi.fn()
    const { result } = renderHookWithProviders(() =>
      useSocialAnswer(onSignedIn),
    )

    await act(() =>
      result.current({
        clientId: '__PRODUCT_APP__',
        id_token: 'credential',
        provider: '__SOCIAL_PROVIDER__',
        transactionId: 'tx_1',
      }),
    )

    expect(signIn.mock.calls[0]?.[0].body).toEqual({
      id_token: 'credential',
      provider: '__SOCIAL_PROVIDER__',
// turystack:if open_sign_up
      time_zone: expect.any(String),
// turystack:end
      transaction_id: 'tx_1',
    })
    expect(accept).not.toHaveBeenCalled()
    expect(onSignedIn).toHaveBeenCalledWith(CALLBACK)
  })

  it('accepts the invitation the person came from', async () => {
    accept.mockResolvedValue(NEXT)

    const onSignedIn = vi.fn()
    const { result } = renderHookWithProviders(() =>
      useSocialAnswer(onSignedIn),
    )

    await act(() =>
      result.current({
        clientId: '__PRODUCT_APP__',
        id_token: 'credential',
        invitationToken: 'k3Jf9xQ2',
        provider: '__SOCIAL_PROVIDER__',
        transactionId: 'tx_1',
      }),
    )

    expect(accept.mock.calls[0]?.[0].body).toMatchObject({
      id_token: 'credential',
      provider: '__SOCIAL_PROVIDER__',
      token: 'k3Jf9xQ2',
      transaction_id: 'tx_1',
    })
    expect(signIn).not.toHaveBeenCalled()
    expect(onSignedIn).toHaveBeenCalledWith(CALLBACK)
  })
// turystack:if company && open_sign_up

  it('says the account already existed when the sign-up founded an organization for it', async () => {
    signIn.mockResolvedValue({
      ...NEXT,
      account_existed: true,
    })

    const onAccountExisted = vi.fn()
    const onSignedIn = vi.fn()
    const { result } = renderHookWithProviders(() =>
      useSocialAnswer(onSignedIn, onAccountExisted),
    )

    await act(() =>
      result.current({
        clientId: '__PRODUCT_APP__',
        id_token: 'credential',
        provider: '__SOCIAL_PROVIDER__',
        signUp: true,
        transactionId: 'tx_1',
      }),
    )

    expect(signIn.mock.lastCall?.[0].body).toMatchObject({
      sign_up: true,
    })
    expect(onAccountExisted).toHaveBeenCalledWith(CALLBACK)
    expect(onSignedIn).not.toHaveBeenCalled()
  })
// turystack:end
})
