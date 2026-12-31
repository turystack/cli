// turystack:file-if sign_up_email_code || sign_up_phone_code && sign_up_form
import type { SignUpBody } from '@/~sdk/user/sign-up'
import type { SentCode } from '@/hooks/use-sent-code/use-sent-code.types'

export type SignUpDetails = Omit<
  SignUpBody,
  // turystack:if sign_up_email_code
  | 'email_code'
  // turystack:end
  // turystack:if sign_up_phone_code
  | 'phone_code'
  // turystack:end
  | 'time_zone'
  | 'transaction_id'
>

export type SignUpSentCodes = {
// turystack:if sign_up_email_code
  email: SentCode
// turystack:end
// turystack:if sign_up_phone_code
  phone: SentCode
// turystack:end
}

export type UserSignUpCodeFormProps = {
  clientId: string
  details: SignUpDetails
// turystack:if company
  onAccountExisted: (url: string) => void
// turystack:end
  onBack: () => void
  onSendAgain: (contact: string) => Promise<SentCode>
  onSignedIn: (url: string) => void
  sentCodes: SignUpSentCodes
  transactionId: string
}
