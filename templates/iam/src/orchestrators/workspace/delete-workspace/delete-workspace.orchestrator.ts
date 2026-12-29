// turystack:file-if workspaces
import { Inject, Injectable } from '@nestjs/common'

import { Transactional } from '@turystack/nestjs-database'

import type { Workspace } from '@/entities/workspace/index.js'
import type { DeleteWorkspaceOrchestratorInput, DeleteWorkspaceOrchestratorOptions } from '@/orchestrators/workspace/delete-workspace/delete-workspace.types.js'
import { RevokeWorkspaceInvitationsUseCase } from '@/use-cases/invitation/revoke-workspace-invitations/index.js'
import { DeleteWorkspaceMembershipsUseCase } from '@/use-cases/membership/delete-workspace-memberships/index.js'
import { ChangeSessionWorkspaceUseCase } from '@/use-cases/session/change-session-workspace/index.js'
import { DeleteWorkspaceUseCase } from '@/use-cases/workspace/delete-workspace/index.js'

@Injectable()
export class DeleteWorkspaceOrchestrator {
  constructor(
    @Inject(DeleteWorkspaceUseCase)
    private readonly deleteWorkspaceUseCase: DeleteWorkspaceUseCase,
    @Inject(DeleteWorkspaceMembershipsUseCase)
    private readonly deleteWorkspaceMembershipsUseCase: DeleteWorkspaceMembershipsUseCase,
    @Inject(RevokeWorkspaceInvitationsUseCase)
    private readonly revokeWorkspaceInvitationsUseCase: RevokeWorkspaceInvitationsUseCase,
    @Inject(ChangeSessionWorkspaceUseCase)
    private readonly changeSessionWorkspaceUseCase: ChangeSessionWorkspaceUseCase,
  ) {}

  @Transactional()
  async execute(input: DeleteWorkspaceOrchestratorInput, options: DeleteWorkspaceOrchestratorOptions): Promise<Workspace> {
    const workspaceDeleted = await this.deleteWorkspaceUseCase.execute(input, { reader: options.reader })
    const scope = {
      workspace_id: workspaceDeleted.workspace_id,
    }

    await this.deleteWorkspaceMembershipsUseCase.execute(scope, { reader: options.reader })
    await this.revokeWorkspaceInvitationsUseCase.execute(scope, { reader: options.reader })
    await this.changeSessionWorkspaceUseCase.execute(scope, { reader: options.reader })

    return workspaceDeleted
  }
}
