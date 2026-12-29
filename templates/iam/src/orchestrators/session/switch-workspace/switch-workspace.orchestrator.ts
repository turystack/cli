// turystack:file-if workspaces
import { Inject, Injectable } from '@nestjs/common'

import { Transactional } from '@turystack/nestjs-database'

import type { SwitchWorkspaceOrchestratorInput, SwitchWorkspaceOrchestratorOptions } from '@/orchestrators/session/switch-workspace/switch-workspace.types.js'
import { GetMembershipScopeUseCase } from '@/use-cases/membership/get-membership-scope/index.js'
import { ChangeSessionScopeUseCase } from '@/use-cases/session/change-session-scope/index.js'

@Injectable()
export class SwitchWorkspaceOrchestrator {
  constructor(
    @Inject(GetMembershipScopeUseCase)
    private readonly getMembershipScopeUseCase: GetMembershipScopeUseCase,
    @Inject(ChangeSessionScopeUseCase)
    private readonly changeSessionScopeUseCase: ChangeSessionScopeUseCase,
  ) {}

  @Transactional()
  async execute(input: SwitchWorkspaceOrchestratorInput, options: SwitchWorkspaceOrchestratorOptions) {
    const scope = await this.getMembershipScopeUseCase.execute({
      organization_id: input.organization_id,
      organization_kind: input.organization_kind,
      user_id: input.user_id,
      workspace_id: input.workspace_id,
    }, { reader: options.reader })

    await this.changeSessionScopeUseCase.execute({
      ...scope,
      session_id: input.session_id,
      user_id: input.user_id,
    }, { reader: options.reader })

    return scope
  }
}
