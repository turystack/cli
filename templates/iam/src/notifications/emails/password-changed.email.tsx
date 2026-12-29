// turystack:file-if sign_in_password && notice_email
import {
  defineEmail,
  EmailHeading,
  EmailText,
} from '@turystack/nestjs-notifications/email'

export const passwordChangedEmail = defineEmail<{
  user_id: string
}>({
  id: 'iam.password_changed',
  preview: (t) => t('iam.emails.passwordChanged.preview'),
  render: (t) => (
    <>
      <EmailHeading>{t('iam.emails.passwordChanged.title')}</EmailHeading>
      <EmailText>{t('iam.emails.passwordChanged.body')}</EmailText>
      <EmailText tone="muted">{t('iam.emails.passwordChanged.note')}</EmailText>
    </>
  ),
  subject: (t) => t('iam.emails.passwordChanged.subject'),
})
