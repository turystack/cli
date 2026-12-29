// turystack:file-if invite_email
import {
  defineEmail,
  EmailButton,
  EmailHeading,
  EmailText,
} from '@turystack/nestjs-notifications/email'

export const invitationEmail = defineEmail<{
  link: string
  token: string
}>({
  id: 'iam.invitation',
  preview: (t) => t('iam.emails.invitation.preview'),
  render: (t, properties) => (
    <>
      <EmailHeading>{t('iam.emails.invitation.title')}</EmailHeading>
      <EmailText>{t('iam.emails.invitation.body')}</EmailText>
      <EmailButton href={properties.link}>
        {t('iam.emails.invitation.action')}
      </EmailButton>
      <EmailText tone="muted">{t('iam.emails.invitation.note')}</EmailText>
    </>
  ),
  subject: (t) => t('iam.emails.invitation.subject'),
})
