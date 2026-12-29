// turystack:file-if sign_in_social
import { Inject, Injectable } from '@nestjs/common'

import { Transactional } from '@turystack/nestjs-database'

import type { UserSocialIdentity } from '@/entities/user-social-identity/index.js'
import type {
  DeleteUserSocialIdentityOrchestratorInput,
  DeleteUserSocialIdentityOrchestratorOptions,
} from '@/orchestrators/user-social-identity/delete-user-social-identity/delete-user-social-identity.types.js'
import { VerifySocialIdentityUnlinkUseCase } from '@/use-cases/user/verify-social-identity-unlink/index.js'
import { DeleteUserSocialIdentityUseCase } from '@/use-cases/user-social-identity/delete-user-social-identity/index.js'

@Injectable()
export class DeleteUserSocialIdentityOrchestrator {
  constructor(
    @Inject(VerifySocialIdentityUnlinkUseCase)
    private readonly verifySocialIdentityUnlinkUseCase: VerifySocialIdentityUnlinkUseCase,
    @Inject(DeleteUserSocialIdentityUseCase)
    private readonly deleteUserSocialIdentityUseCase: DeleteUserSocialIdentityUseCase,
  ) {}

  @Transactional()
  async execute(
    input: DeleteUserSocialIdentityOrchestratorInput,
    options: DeleteUserSocialIdentityOrchestratorOptions,
  ): Promise<UserSocialIdentity> {
    await this.verifySocialIdentityUnlinkUseCase.execute(input, {
      reader: options.reader,
    })

    return this.deleteUserSocialIdentityUseCase.execute(
      {
        user_social_identity_id: input.user_social_identity_id,
      },
      { reader: options.reader },
    )
  }
}
