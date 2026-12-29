// turystack:file-if email_proof && phone_proof
import {
  defineEmail,
  EmailHeading,
  EmailStrong,
  EmailText,
} from '@turystack/nestjs-notifications/email'

export const phoneChangedEmail = defineEmail<{
  phone: string
}>({
  id: 'iam.phone_changed',
  preview: (t) => t('iam.emails.phoneChanged.preview'),
  render: (t, properties) => (
    <>
      <EmailHeading>{t('iam.emails.phoneChanged.title')}</EmailHeading>
      <EmailText>
        {t.rich('iam.emails.phoneChanged.body', {
          phone: properties.phone,
          strong: (chunks) => <EmailStrong>{chunks}</EmailStrong>,
        })}
      </EmailText>
      <EmailText tone="muted">{t('iam.emails.phoneChanged.note')}</EmailText>
    </>
  ),
  subject: (t) => t('iam.emails.phoneChanged.subject'),
})
