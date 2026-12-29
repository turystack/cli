// turystack:file-if sign_in_password
export type UserSignInFormProps = {
  clientId: string
  onForgotPassword: () => void
  onSignedIn: (url: string) => void
// turystack:if sign_up_form
  onSignUp: () => void
// turystack:end
// turystack:if sign_in_code
  onUseCode: () => void
// turystack:end
  transactionId: string
}
