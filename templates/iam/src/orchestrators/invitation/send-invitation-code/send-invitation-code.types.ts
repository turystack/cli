// turystack:file-if invite_link
import type { InvitationToken } from '@/entities/invitation/index.js'
import type { User } from '@/entities/user/index.js'

export type SendInvitationCodeOrchestratorInput = {
  // Nobody holds the contact yet: the code is read in the language of the page.
  locale: User['locale']
  token: InvitationToken
}
