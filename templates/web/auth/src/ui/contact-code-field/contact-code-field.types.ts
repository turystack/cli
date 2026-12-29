// turystack:file-if contact_code
import type { OTPInputProps } from '@turystack/react-ui'

import type { SentCode } from '@/hooks/use-sent-code/use-sent-code.types'

export type ContactCodeFieldProps = Pick<OTPInputProps, 'value'> & {
  contact: string
  invalid: boolean
  label: string
  onChange: (code: string) => void
  onRefused: (error: unknown) => void
  onSendAgain: (contact: string) => Promise<SentCode>
  sentCode: SentCode
}
