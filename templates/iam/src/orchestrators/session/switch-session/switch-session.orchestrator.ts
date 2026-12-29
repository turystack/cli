// turystack:file-if company
import { Inject, Injectable } from '@nestjs/common'

import { Transactional } from '@turystack/nestjs-database'

import type { SwitchSessionOrchestratorInput, SwitchSessionOrchestratorOptions } from '@/orchestrators/session/switch-session/switch-session.types.js'
import { GetMembershipScopeUseCase } from '@/use-cases/membership/get-membership-scope/index.js'
import { ChangeSessionScopeUseCase } from '@/use-cases/session/change-session-scope/index.js'

@Injectable()
export class SwitchSessionOrchestrator {
  constructor(
    @Inject(GetMembershipScopeUseCase)
    private readonly getMembershipScopeUseCase: GetMembershipScopeUseCase,
    @Inject(ChangeSessionScopeUseCase)
    private readonly changeSessionScopeUseCase: ChangeSessionScopeUseCase,
  ) {}

  @Transactional()
  async execute(input: SwitchSessionOrchestratorInput, options: SwitchSessionOrchestratorOptions) {
    const scope = await this.getMembershipScopeUseCase.execute({
      organization_id: input.organization_id,
      organization_kind: input.organization_kind,
      user_id: input.user_id,
    }, { reader: options.reader })

    await this.changeSessionScopeUseCase.execute({
      ...scope,
      session_id: input.session_id,
      user_id: input.user_id,
    }, { reader: options.reader })

    return scope
  }
}
