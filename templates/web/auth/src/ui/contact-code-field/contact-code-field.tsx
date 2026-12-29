// turystack:file-if contact_code
import { useState } from 'react'
import { useTranslations } from 'use-intl'

import { Button, Flex, Form, OTPInput } from '@turystack/react-ui'

import { useSentCode } from '@/hooks/use-sent-code/use-sent-code'
import type { ContactCodeFieldProps } from '@/ui/contact-code-field/contact-code-field.types'

const CODE_PATTERN = [
  3,
  3,
]

/** The code that proves one contact, with its own way to ask for another. */
export function ContactCodeField({
  contact,
  invalid,
  label,
  onChange,
  onRefused,
  onSendAgain,
  sentCode,
  value,
}: ContactCodeFieldProps) {
  const t = useTranslations('iam.signUp.code')
  const tApp = useTranslations('app')
  const [sending, setSending] = useState(false)
  const countdown = useSentCode(sentCode)

  async function handleSendAgain() {
    setSending(true)

    try {
      countdown.restart(await onSendAgain(contact))
      onChange('')
    } catch (error) {
      onRefused(error)
      countdown.hold(error)
    } finally {
      setSending(false)
    }
  }

  const refusedCode = invalid ? t('invalid') : undefined
  const codeError = countdown.expired ? tApp('codeExpired') : refusedCode

  return (
    <Flex align="stretch" direction="column" gap="xs">
      <Form.Field
        description={
          codeError
            ? undefined
            : t('sentTo', {
                contact,
              })
        }
        error={codeError}
        label={label}
      >
        <OTPInput
          onChange={(next) => onChange(next ?? '')}
          pattern={CODE_PATTERN}
          placeholder={t('placeholder')}
          value={value}
        />
      </Form.Field>
      <Flex justify="start">
        <Button
          disabled={countdown.waiting}
          loading={sending}
          onClick={handleSendAgain}
          size="sm"
          variant="link"
        >
          {countdown.waiting
            ? t('resendIn', {
                time: countdown.time,
              })
            : t('resend')}
        </Button>
      </Flex>
    </Flex>
  )
}
