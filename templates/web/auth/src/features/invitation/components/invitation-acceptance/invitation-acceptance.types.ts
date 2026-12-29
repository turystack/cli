import type { InvitationPreview } from '@/~sdk/types/invitation-preview'

export type InvitationAcceptanceProps = {
  clientId: string
// turystack:if account_form || sign_in_apple
  onAccepted: (url: string) => void
// turystack:end
// turystack:if company
  onContinue: (kind: InvitationPreview['organization']['kind']) => void
// turystack:else
  onContinue: () => void
// turystack:end
// turystack:if invite_link
  onProved: (token: string) => void
// turystack:end
  token: string
  transactionId: string
}

// turystack:if account_form
export type InvitationAccountProps = Pick<
  InvitationAcceptanceProps,
  'clientId' | 'onAccepted' | 'token' | 'transactionId'
> & {
  preview: InvitationPreview
}

// turystack:else
export type InvitationAccountProps = Omit<
  InvitationAcceptanceProps,
// turystack:if invite_link
  'onContinue' | 'onProved'
// turystack:else
  'onContinue'
// turystack:end
>

// turystack:end
// turystack:if company
export type InvitationContinueButtonProps = Pick<
  InvitationAcceptanceProps,
  'onContinue'
> & {
  kind: InvitationPreview['organization']['kind']
}

// turystack:end
export type InvitationContextProps = {
  preview: InvitationPreview
}
