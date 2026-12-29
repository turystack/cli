// turystack:file-if invite_email
import {
  defineEmail,
  EmailButton,
  EmailHeading,
  EmailStrong,
  EmailText,
} from '@turystack/nestjs-notifications/email'

export const invitationEmail = defineEmail<{
  link: string
  organization_name: string
  token: string
}>({
  id: 'iam.invitation',
  preview: (t, properties) =>
    t('iam.emails.invitation.preview', {
      organization: properties.organization_name,
    }),
  render: (t, properties) => (
    <>
      <EmailHeading>{t('iam.emails.invitation.title')}</EmailHeading>
      <EmailText>
        {t.rich('iam.emails.invitation.body', {
          organization: properties.organization_name,
          strong: (chunks) => <EmailStrong>{chunks}</EmailStrong>,
        })}
      </EmailText>
      <EmailButton href={properties.link}>
        {t('iam.emails.invitation.action')}
      </EmailButton>
      <EmailText tone="muted">{t('iam.emails.invitation.note')}</EmailText>
    </>
  ),
  subject: (t, properties) =>
    t('iam.emails.invitation.subject', {
      organization: properties.organization_name,
    }),
})
