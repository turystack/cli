// turystack:file-if sign_up_email_code || sign_up_phone_code || account_form && invitation_email_code
import { act } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderHookWithProviders } from '@turystack/react-testing'

import { answerWith } from '__SCOPE__/web-ui/testing'
import { sendCode } from '@/~sdk/session/send-code'
import { useSignUpCode } from '@/hooks/use-sign-up-code/use-sign-up-code'
import { makeCodeDispatch } from '@/support/test/fixtures/code-dispatch'

const send = vi.fn()

answerWith(sendCode, send)

const CONTACT = '__SIGN_UP_CONTACT__'

describe('useSignUpCode', () => {
  it('asks for one code while another may not go, and for a new one when the person asks', async () => {
    send.mockImplementation(() => Promise.resolve(makeCodeDispatch()))

    const { result } = renderHookWithProviders(() => useSignUpCode('tx_1'))

    await act(() => result.current.sendOnce(CONTACT))
    await act(() => result.current.sendOnce(CONTACT))

    expect(send).toHaveBeenCalledTimes(1)
    expect(send).toHaveBeenCalledWith({
      body: {
        __IDENTIFIER__: CONTACT,
        purpose: 'sign_up',
        transaction_id: 'tx_1',
      },
    })

    await act(() => result.current.sendAgain(CONTACT))

    expect(send).toHaveBeenCalledTimes(2)
  })
})
