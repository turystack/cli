// turystack:file-if notice_email
import {
  defineEmail,
  EmailHeading,
  EmailStrong,
  EmailText,
} from '@turystack/nestjs-notifications/email'

export const newSignInEmail = defineEmail<{
  device: string | null
}>({
  id: 'iam.new_sign_in',
  preview: (t) => t('iam.emails.newSignIn.preview'),
  render: (t, properties) => (
    <>
      <EmailHeading>{t('iam.emails.newSignIn.title')}</EmailHeading>
      <EmailText>
        {t.rich('iam.emails.newSignIn.body', {
          device: properties.device ?? t('iam.emails.newSignIn.unknownDevice'),
          strong: (chunks) => <EmailStrong>{chunks}</EmailStrong>,
        })}
      </EmailText>
      <EmailText tone="muted">{t('iam.emails.newSignIn.note')}</EmailText>
    </>
  ),
  subject: (t) => t('iam.emails.newSignIn.subject'),
})
