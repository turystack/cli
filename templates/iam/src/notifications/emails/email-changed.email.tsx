// turystack:file-if email_proof
import {
  defineEmail,
  EmailHeading,
  EmailStrong,
  EmailText,
} from '@turystack/nestjs-notifications/email'

export const emailChangedEmail = defineEmail<{
  email: string
}>({
  id: 'iam.email_changed',
  preview: (t) => t('iam.emails.emailChanged.preview'),
  render: (t, properties) => (
    <>
      <EmailHeading>{t('iam.emails.emailChanged.title')}</EmailHeading>
      <EmailText>
        {t.rich('iam.emails.emailChanged.body', {
          email: properties.email,
          strong: (chunks) => <EmailStrong>{chunks}</EmailStrong>,
        })}
      </EmailText>
      <EmailText tone="muted">{t('iam.emails.emailChanged.note')}</EmailText>
    </>
  ),
  subject: (t) => t('iam.emails.emailChanged.subject'),
})
