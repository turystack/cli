// turystack:file-if phone_proof && sign_in_password || phone_proof && sign_in_code
import type { PhoneNumberInputProps } from '__SCOPE__/web-ui'

export type IdentifierFieldProps = Pick<
  PhoneNumberInputProps,
  'name' | 'onBlur' | 'onChange' | 'value'
> & {
  invalid: boolean
// turystack:if sign_in_password && phone_proof && email_proof && sign_in_email_code && !sign_in_phone_code || sign_in_password && phone_proof && email_proof && !sign_in_email_code && sign_in_phone_code
  /** The only contact it takes, where a code goes to one of them alone. */
  kind?: IdentifierKind
// turystack:end
}
// turystack:if identify_email && identify_phone

export type IdentifierKind = 'email' | 'phone'

export type IdentifierKindOption = {
  kind: IdentifierKind
  label: string
}
// turystack:end
