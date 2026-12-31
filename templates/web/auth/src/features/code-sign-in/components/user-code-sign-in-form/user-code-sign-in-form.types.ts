// turystack:file-if sign_in_code
import type { SentCode } from '@/hooks/use-sent-code/use-sent-code.types'

export type UserCodeSignInFormProps = {
  clientId: string
  onSignedIn: (url: string) => void
// turystack:if sign_in_password
  onUsePassword: () => void
// turystack:end
// turystack:if !sign_in_password && sign_up_form || company && sign_up_form
  onSignUp: () => void
// turystack:end
  transactionId: string
}

export type UserCode__Identifier__StepProps = Pick<UserCodeSignInFormProps, 'clientId'> & {
  onRequested: (__IDENTIFIER__: string, sent: SentCode) => void
  // turystack:if sign_up_code
  transactionId: string
  // turystack:end
}

export type UserCodeEntryStepProps = Pick<
  UserCodeSignInFormProps,
  'clientId' | 'onSignedIn' | 'transactionId'
> & {
  __IDENTIFIER__: string
  onChange__Identifier__: () => void
// turystack:if company && sign_up_form
  onSignUp?: () => void // absent where the application opens no account
// turystack:end
  sentCode?: SentCode
}
