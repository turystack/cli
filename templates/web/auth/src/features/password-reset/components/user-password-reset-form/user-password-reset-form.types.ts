// turystack:file-if sign_in_password
import type { SentCode } from '@/hooks/use-sent-code/use-sent-code.types'

export type UserPasswordResetFormProps = {
  clientId: string
  onReset: (url: string) => void
  onSignIn: () => void
  transactionId: string
}

export type UserReset__Identifier__StepProps = Pick<
  UserPasswordResetFormProps,
  'clientId'
> & {
  onRequested: (__IDENTIFIER__: string, sent: SentCode) => void
  // turystack:if sign_up_code
  transactionId: string
  // turystack:end
}

export type UserResetCodeStepProps = Pick<
  UserPasswordResetFormProps,
  'clientId' | 'onReset' | 'transactionId'
> & {
  __IDENTIFIER__: string
  onChange__Identifier__: () => void
  sentCode?: SentCode
}
