// turystack:file-if email_proof
import {
  defineEmail,
  EmailCode,
  EmailHeading,
  EmailText,
} from '@turystack/nestjs-notifications/email'

import type { OtpPurpose } from '@/entities/otp/index.js'

export const codeEmail = defineEmail<{
  code: string
  purpose: OtpPurpose
}>({
  id: 'iam.code',
  preview: (t) => t('iam.emails.code.preview'),
  render: (t, properties) => (
    <>
      <EmailHeading>{t('iam.emails.code.title')}</EmailHeading>
      <EmailText>{t('iam.emails.code.body')}</EmailText>
      <EmailCode>{properties.code}</EmailCode>
      <EmailText tone="muted">{t('iam.emails.code.note')}</EmailText>
    </>
  ),
  subject: (t) => t('iam.emails.code.subject'),
})
