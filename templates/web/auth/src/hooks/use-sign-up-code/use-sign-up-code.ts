// turystack:file-if sign_up_email_code || sign_up_phone_code || account_form && invitation_email_code
import { useRef } from 'react'

import { useSendCode } from '@/~sdk/session/send-code'
import type { SentCode } from '@/hooks/use-sent-code/use-sent-code.types'

/**
 * The codes that prove the contacts of an account being opened. `sendOnce`
 * hands back the code already on its way while another may not go yet, so
 * leaving the step and coming back asks for none; `sendAgain` always asks.
 */
export function useSignUpCode(transactionId: string) {
  const requestCode = useSendCode()
  const sentCodes = useRef(new Map<string, SentCode>())

  async function sendAgain(contact: string): Promise<SentCode> {
    const sentCode = await requestCode.mutateAsync({
      body: {
        __IDENTIFIER__: contact,
        purpose: 'sign_up',
        transaction_id: transactionId,
      },
    })

    sentCodes.current.set(contact, sentCode)

    return sentCode
  }

  async function sendOnce(contact: string): Promise<SentCode> {
    const sentCode = sentCodes.current.get(contact)

    if (
      sentCode !== undefined &&
      Date.parse(sentCode.resend_available_at) > Date.now()
    ) {
      return sentCode
    }

    return sendAgain(contact)
  }

  return {
    sendAgain,
    sendOnce,
  }
}
