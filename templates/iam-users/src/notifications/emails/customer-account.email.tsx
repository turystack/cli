// turystack:file-if customer_notice_email
import {
  defineEmail,
  EmailHeading,
  EmailText,
} from '@turystack/nestjs-notifications/email'

export const customerAccountEmail = defineEmail<{
  user_id: string
}>({
  id: 'iam.customer_account',
  preview: (t) => t('iam.emails.customerAccount.preview'),
  render: (t) => (
    <>
      <EmailHeading>{t('iam.emails.customerAccount.title')}</EmailHeading>
      <EmailText>{t('iam.emails.customerAccount.body')}</EmailText>
      <EmailText tone="muted">{t('iam.emails.customerAccount.note')}</EmailText>
    </>
  ),
  subject: (t) => t('iam.emails.customerAccount.subject'),
})
