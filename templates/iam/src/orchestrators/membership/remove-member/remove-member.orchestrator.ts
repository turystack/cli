// turystack:file-if company
import { Inject, Injectable } from '@nestjs/common'

import { Transactional } from '@turystack/nestjs-database'

import type { Membership } from '@/entities/membership/index.js'
import type { RemoveMemberOrchestratorInput, RemoveMemberOrchestratorOptions } from '@/orchestrators/membership/remove-member/remove-member.types.js'
import { DeleteMembershipUseCase } from '@/use-cases/membership/delete-membership/index.js'
import { RevokeSessionsUseCase } from '@/use-cases/session/revoke-sessions/index.js'

// Who leaves is signed out of that organization alone, in the same transaction.
@Injectable()
export class RemoveMemberOrchestrator {
  constructor(
    @Inject(DeleteMembershipUseCase)
    private readonly deleteMembershipUseCase: DeleteMembershipUseCase,
    @Inject(RevokeSessionsUseCase)
    private readonly revokeSessionsUseCase: RevokeSessionsUseCase,
  ) {}

  @Transactional()
  async execute(input: RemoveMemberOrchestratorInput, options: RemoveMemberOrchestratorOptions): Promise<Membership> {
    const membershipDeleted = await this.deleteMembershipUseCase.execute(input, { reader: options.reader })

    await this.revokeSessionsUseCase.execute({
      organization_id: membershipDeleted.organization_id,
      reason: 'signed_out_elsewhere',
      user_id: membershipDeleted.user_id,
    }, { reader: options.reader })

    return membershipDeleted
  }
}
