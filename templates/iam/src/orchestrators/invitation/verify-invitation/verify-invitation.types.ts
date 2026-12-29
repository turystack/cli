// turystack:file-if invite_link
import type { InvitationToken } from '@/entities/invitation/index.js'
import type { OtpCode } from '@/entities/otp/index.js'

export type VerifyInvitationOrchestratorInput = {
  code: OtpCode
  token: InvitationToken
}
