// turystack:file-if phone_required
import type { AcceptInvitationBody } from '@/~sdk/invitation/accept-invitation'
// turystack:if sign_up_phone_code
import type { SentCode } from '@/hooks/use-sent-code/use-sent-code.types'
// turystack:end
import type { SignInOrigin } from '@/hooks/use-refusal/use-refusal.types'

// turystack:if sign_up_phone_code
export type UserPhone = Required<
  Pick<AcceptInvitationBody, 'phone' | 'phone_code'>
>
// turystack:else
export type UserPhone = Required<Pick<AcceptInvitationBody, 'phone'>>
// turystack:end

export type UserPhoneFormProps = SignInOrigin & {
  onBack?: () => void
  onSubmit: (phone: UserPhone) => Promise<void>
// turystack:if sign_up_phone_code
  transactionId: string
// turystack:end
}
// turystack:if sign_up_phone_code

export type UserPhoneNumberStepProps = SignInOrigin &
  Pick<UserPhoneFormProps, 'onBack'> & {
    onSendCode: (phone: string) => Promise<void>
    phone: string
  }

export type UserPhoneCodeStepProps = SignInOrigin &
  Pick<UserPhoneFormProps, 'onSubmit'> & {
    onBack: () => void
    onSendAgain: (phone: string) => Promise<SentCode>
    phone: string
    sentCode: SentCode
  }
// turystack:end
