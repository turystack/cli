// turystack:file-if account_form && invitation_email
import type { AcceptInvitationBody } from '@/~sdk/invitation/accept-invitation'
// turystack:if invitation_email_code
import type { SentCode } from '@/hooks/use-sent-code/use-sent-code.types'
// turystack:end
import type { SignInOrigin } from '@/hooks/use-refusal/use-refusal.types'

// turystack:if invitation_email_code
export type UserEmail = Required<
  Pick<AcceptInvitationBody, 'email' | 'email_code'>
>
// turystack:else
export type UserEmail = Required<Pick<AcceptInvitationBody, 'email'>>
// turystack:end

export type UserEmailFormProps = SignInOrigin & {
  onBack?: () => void
  onSubmit: (email: UserEmail) => Promise<void>
// turystack:if invitation_email_code
  transactionId: string
// turystack:end
}
// turystack:if invitation_email_code

export type UserEmailNumberStepProps = SignInOrigin &
  Pick<UserEmailFormProps, 'onBack'> & {
    onSendCode: (email: string) => Promise<void>
    email: string
  }

export type UserEmailCodeStepProps = SignInOrigin &
  Pick<UserEmailFormProps, 'onSubmit'> & {
    onBack: () => void
    onSendAgain: (email: string) => Promise<SentCode>
    email: string
    sentCode: SentCode
  }
// turystack:end
