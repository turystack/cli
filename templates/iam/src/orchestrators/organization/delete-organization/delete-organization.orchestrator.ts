// turystack:file-if company
import { Inject, Injectable } from '@nestjs/common'

import type { ReaderOf } from '@turystack/nestjs-context'

import { Transactional } from '@turystack/nestjs-database'

import { NEXT_OWN_ORGANIZATION_QUERY, type Organization } from '@/entities/organization/index.js'
import type { DeleteOrganizationOrchestratorInput, DeleteOrganizationOrchestratorOptions } from '@/orchestrators/organization/delete-organization/delete-organization.types.js'
import { RevokeOrganizationInvitationsUseCase } from '@/use-cases/invitation/revoke-organization-invitations/index.js'
import { GetMembershipScopeUseCase } from '@/use-cases/membership/get-membership-scope/index.js'
import { DeleteOrganizationMembershipsUseCase } from '@/use-cases/membership/delete-organization-memberships/index.js'
import { DeleteOrganizationUseCase } from '@/use-cases/organization/delete-organization/index.js'
import { ListOrganizationsUseCase } from '@/use-cases/organization/list-organizations/index.js'
import { ChangeSessionOrganizationUseCase } from '@/use-cases/session/change-session-organization/index.js'
import { ChangeSessionScopeUseCase } from '@/use-cases/session/change-session-scope/index.js'
// turystack:if workspaces
import { DeleteOrganizationWorkspacesUseCase } from '@/use-cases/workspace/delete-organization-workspaces/index.js'
// turystack:end

@Injectable()
export class DeleteOrganizationOrchestrator {
  constructor(
    @Inject(DeleteOrganizationUseCase)
    private readonly deleteOrganizationUseCase: DeleteOrganizationUseCase,
    @Inject(DeleteOrganizationMembershipsUseCase)
    private readonly deleteOrganizationMembershipsUseCase: DeleteOrganizationMembershipsUseCase,
    @Inject(RevokeOrganizationInvitationsUseCase)
    private readonly revokeOrganizationInvitationsUseCase: RevokeOrganizationInvitationsUseCase,
// turystack:if workspaces
    @Inject(DeleteOrganizationWorkspacesUseCase)
    private readonly deleteOrganizationWorkspacesUseCase: DeleteOrganizationWorkspacesUseCase,
// turystack:end
    @Inject(ChangeSessionOrganizationUseCase)
    private readonly changeSessionOrganizationUseCase: ChangeSessionOrganizationUseCase,
    @Inject(ListOrganizationsUseCase)
    private readonly listOrganizationsUseCase: ListOrganizationsUseCase,
    @Inject(GetMembershipScopeUseCase)
    private readonly getMembershipScopeUseCase: GetMembershipScopeUseCase,
    @Inject(ChangeSessionScopeUseCase)
    private readonly changeSessionScopeUseCase: ChangeSessionScopeUseCase,
  ) {}

  // The session that deletes moves to the person's oldest organization left, or stays with none.
  @Transactional()
  async execute(input: DeleteOrganizationOrchestratorInput, options: DeleteOrganizationOrchestratorOptions): Promise<Organization> {
    const organizationDeleted = await this.deleteOrganizationUseCase.execute({
      organization_id: input.organization_id,
    }, { reader: options.reader })
    const scope = {
      organization_id: organizationDeleted.organization_id,
    }

    await this.deleteOrganizationMembershipsUseCase.execute(scope, { reader: options.reader })
    await this.revokeOrganizationInvitationsUseCase.execute(scope, { reader: options.reader })
// turystack:if workspaces
    await this.deleteOrganizationWorkspacesUseCase.execute(scope, { reader: options.reader })
// turystack:end
    await this.changeSessionOrganizationUseCase.execute(scope, { reader: options.reader })

    const sessionId = input.session_id

    if (sessionId === undefined) {
      return organizationDeleted
    }

    // The organization is gone: moving the session on is the person's own.
    const person: ReaderOf<'person'> = {
      kind: 'person',
      user_id: input.user_id,
    }
    const left = await this.listOrganizationsUseCase.execute({
      kind: input.organization_kind,
      member_id: input.user_id,
      query: NEXT_OWN_ORGANIZATION_QUERY,
    }, { reader: person })
    const [next] = left.data

    if (!next) {
      return organizationDeleted
    }

    const nextScope = await this.getMembershipScopeUseCase.execute({
      organization_id: next.organization_id,
      organization_kind: input.organization_kind,
      user_id: input.user_id,
    }, { reader: person })

    await this.changeSessionScopeUseCase.execute({
      ...nextScope,
      session_id: sessionId,
      user_id: input.user_id,
    }, { reader: person })

    return organizationDeleted
  }
}
