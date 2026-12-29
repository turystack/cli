export type InvitationSituation =
  | 'accepted'
  | 'expired'
  | 'pending'
  | 'revoked'

export type InvitationStatusProps = {
  status: InvitationSituation
}
