import { Inject, Injectable } from '@nestjs/common'

import { systemReader } from '@turystack/nestjs-context'

// turystack:if invite_link
import { Otp } from '@/entities/otp/index.js'
// turystack:end
import type { GetInvitationOrchestratorInput } from '@/orchestrators/invitation/get-invitation/get-invitation.types.js'
import { GetAcceptableInvitationUseCase } from '@/use-cases/invitation/get-acceptable-invitation/index.js'

// The offer as the link shows it: who invites, and to what. Whether the address has an account is never said to who only holds the link.
@Injectable()
export class GetInvitationOrchestrator {
  constructor(
    @Inject(GetAcceptableInvitationUseCase)
    private readonly getAcceptableInvitationUseCase: GetAcceptableInvitationUseCase,
  ) {}

  async execute(input: GetInvitationOrchestratorInput) {
    // Nobody is signed in yet: the system reads, and the credential is what proves who asks.
    const reader = systemReader()

    const invitation = await this.getAcceptableInvitationUseCase.execute(input, { reader })
// turystack:if invite_proof
    const contact = invitation.contactProvedBy(input.token)
// turystack:end

    return {
// turystack:if invite_link
      // Masked until a code proves who opened it: a copied link may be with anyone.
      destination:
        contact === null
          ? Otp.maskDestination(invitation.contactToProve())
          : null,
// turystack:end
// turystack:if invite_to_email && !invite_proof
      email: invitation.email,
// turystack:end
// turystack:if invite_to_email && invite_proof
      email: contact === invitation.email ? invitation.email : null,
// turystack:end
      expires_at: invitation.expires_at,
      organization: {
        // Which application the link opens: the platform team works in the backoffice.
        kind: invitation.organization?.kind ?? 'customer',
        name: invitation.organization?.name ?? '',
      },
// turystack:if invite_to_phone && !invite_proof
      phone: invitation.phone,
// turystack:end
// turystack:if invite_to_phone && invite_proof
      phone: contact === invitation.phone ? invitation.phone : null,
// turystack:end
      role: {
        key: invitation.role?.key ?? '',
        name: invitation.role?.name ?? '',
      },
// turystack:if workspaces
      workspace: invitation.workspace
        ? {
            name: invitation.workspace.name,
          }
        : null,
// turystack:end
    }
  }
}
