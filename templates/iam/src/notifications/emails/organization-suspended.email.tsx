// turystack:file-if company && notice_email
import {
  defineEmail,
  EmailHeading,
  EmailStrong,
  EmailText,
} from '@turystack/nestjs-notifications/email'

export const organizationSuspendedEmail = defineEmail<{
  organization_name: string
}>({
  id: 'iam.organization_suspended',
  preview: (t) => t('iam.emails.organizationSuspended.preview'),
  render: (t, properties) => (
    <>
      <EmailHeading>{t('iam.emails.organizationSuspended.title')}</EmailHeading>
      <EmailText>
        {t.rich('iam.emails.organizationSuspended.body', {
          organization: properties.organization_name,
          strong: (chunks) => <EmailStrong>{chunks}</EmailStrong>,
        })}
      </EmailText>
      <EmailText tone="muted">{t('iam.emails.organizationSuspended.note')}</EmailText>
    </>
  ),
  subject: (t, properties) =>
    t('iam.emails.organizationSuspended.subject', {
      organization: properties.organization_name,
    }),
})
