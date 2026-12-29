// turystack:file-if phone
import type { PhoneInputProps } from '@turystack/react-ui'

export type PhoneNumberInputProps = Pick<
  PhoneInputProps,
  'name' | 'onBlur' | 'placeholder'
> & {
  onChange: (phone: string) => void
  value: string // E.164, as the API takes it; empty while nothing is typed
}
