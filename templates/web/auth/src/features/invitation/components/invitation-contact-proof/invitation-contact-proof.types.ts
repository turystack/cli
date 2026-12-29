// turystack:file-if invite_link
import type { InvitationAcceptanceProps } from '@/features/invitation/components/invitation-acceptance/invitation-acceptance.types'
import type { SentCode } from '@/hooks/use-sent-code/use-sent-code.types'

export type InvitationContactProofProps = Pick<
  InvitationAcceptanceProps,
  'clientId' | 'onProved' | 'token'
> & {
  destination: string // masked: who holds a copied link learns no more than this
}

export type InvitationCodeStepProps = InvitationContactProofProps & {
  onSendAgain: () => Promise<SentCode>
  sentCode: SentCode
}
