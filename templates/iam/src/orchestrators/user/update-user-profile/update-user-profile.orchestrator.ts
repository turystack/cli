import { Inject, Injectable } from '@nestjs/common'

import { AppError } from '@turystack/exceptions'
import { omit } from '@turystack/utils'

import type {
  UpdateUserProfileOrchestratorInput,
  UpdateUserProfileOrchestratorOptions,
} from '@/orchestrators/user/update-user-profile/update-user-profile.types.js'
import { CreateUserAvatarFileUseCase } from '@/use-cases/user/create-user-avatar-file/index.js'
import { DeleteUserAvatarFilesUseCase } from '@/use-cases/user/delete-user-avatar-files/index.js'
import { UpdateUserUseCase } from '@/use-cases/user/update-user/index.js'

@Injectable()
export class UpdateUserProfileOrchestrator {
  constructor(
    @Inject(CreateUserAvatarFileUseCase)
    private readonly createUserAvatarFileUseCase: CreateUserAvatarFileUseCase,
    @Inject(UpdateUserUseCase)
    private readonly updateUserUseCase: UpdateUserUseCase,
    @Inject(DeleteUserAvatarFilesUseCase)
    private readonly deleteUserAvatarFilesUseCase: DeleteUserAvatarFilesUseCase,
  ) {}

  async execute(
    input: UpdateUserProfileOrchestratorInput,
    options: UpdateUserProfileOrchestratorOptions,
  ) {
    const profile = omit(input, ['avatar_upload_key'])

    if (input.avatar_upload_key === undefined) {
      return this.updateUserUseCase.execute(profile, options)
    }

    const avatarFileCreated = await this.createUserAvatarFileUseCase.execute(
      {
        upload_key: input.avatar_upload_key,
        user_id: input.user_id,
      },
      options,
    )

    const userUpdated = await this.updateUserUseCase
      .execute(
        {
          ...profile,
          avatar_url: avatarFileCreated.avatar_url,
        },
        options,
      )
      .catch(async (error: unknown) => {
        if (error instanceof AppError) {
          await this.deleteUserAvatarFilesUseCase.execute({
            keys: avatarFileCreated.committed_keys,
          })
        }

        throw error
      })

    await this.deleteUserAvatarFilesUseCase.execute({
      keys: avatarFileCreated.replaced_keys,
    })

    return userUpdated
  }
}
