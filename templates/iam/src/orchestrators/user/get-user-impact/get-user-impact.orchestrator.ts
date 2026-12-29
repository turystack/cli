import { Inject, Injectable } from '@nestjs/common'

import { systemReader } from '@turystack/nestjs-context'

import type {
  GetUserImpactOrchestratorInput,
  GetUserImpactOrchestratorOptions,
} from '@/orchestrators/user/get-user-impact/get-user-impact.types.js'
// turystack:if company
import { ListUserDeletionBlockingUseCase } from '@/use-cases/membership/list-user-deletion-blocking/index.js'
// turystack:end
import { GetUserImpactUseCase } from '@/use-cases/user/get-user-impact/index.js'
// turystack:if !company
import { ListUserDeletionBlockingUseCase } from '@/use-cases/user-role/list-user-deletion-blocking/index.js'
// turystack:end

@Injectable()
export class GetUserImpactOrchestrator {
  constructor(
    @Inject(ListUserDeletionBlockingUseCase)
    private readonly listUserDeletionBlockingUseCase: ListUserDeletionBlockingUseCase,
    @Inject(GetUserImpactUseCase)
    private readonly getUserImpactUseCase: GetUserImpactUseCase,
  ) {}

  async execute(
    input: GetUserImpactOrchestratorInput,
    options: GetUserImpactOrchestratorOptions,
  ) {
    // The person reads only their own place: who else holds it is the system's to count.
    const blocking = await this.listUserDeletionBlockingUseCase.execute(
      {
        user_id: input.user_id,
      },
      { reader: systemReader() },
    )

    return this.getUserImpactUseCase.execute(
      {
        ...input,
        blocking,
      },
      { reader: options.reader },
    )
  }
}
