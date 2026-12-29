import { Inject, Injectable } from '@nestjs/common'

import { InjectRepository, type Repository } from '@turystack/nestjs-database'
import { StorageService } from '@turystack/nestjs-storage'

import { iamExceptions } from '@/support/iam.exceptions.js'

import type {
  CreateUserAvatarFileInput,
  CreateUserAvatarFileOptions,
  CreateUserAvatarFileOutput,
} from '@/use-cases/user/create-user-avatar-file/create-user-avatar-file.types.js'

// Runs before the write: a copy in the storage never holds its transaction open.
@Injectable()
export class CreateUserAvatarFileUseCase {
  constructor(
    @InjectRepository('iam_user')
    private readonly userRepository: Repository<'iam_user'>,
    @Inject(StorageService)
    private readonly storageService: StorageService,
  ) {}

  async execute(
    input: CreateUserAvatarFileInput,
    options: CreateUserAvatarFileOptions,
  ): Promise<CreateUserAvatarFileOutput> {
    const user = await this.userRepository.findByIdOrThrow(
      input.user_id,
      () =>
        new iamExceptions.userNotFound({
          user_id: input.user_id,
        }),
      { reader: options.reader },
    )
    const heldKey = user.avatarKey()

    if (input.upload_key === null) {
      return {
        avatar_url: null,
        committed_keys: [],
        replaced_keys: heldKey === null ? [] : [heldKey],
      }
    }

    const avatarStored = await this.storageService.commitUpload({
      context: 'user_avatar',
      ownerId: user.user_id,
      secondaryTargetId: user.user_id,
      sourceKey: input.upload_key,
      targetId: user.user_id,
    })

    // The same upload sent twice lands on the photo already held, which stays.
    const replaced = heldKey !== null && heldKey !== avatarStored.key

    return {
      avatar_url: avatarStored.url,
      committed_keys: [avatarStored.key],
      replaced_keys: replaced
        ? [input.upload_key, heldKey]
        : [input.upload_key],
    }
  }
}
