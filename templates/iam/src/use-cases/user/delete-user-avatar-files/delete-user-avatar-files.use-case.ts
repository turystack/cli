import { Inject, Injectable } from '@nestjs/common'

import { StorageService } from '@turystack/nestjs-storage'

import type { DeleteUserAvatarFilesInput } from '@/use-cases/user/delete-user-avatar-files/delete-user-avatar-files.types.js'

@Injectable()
export class DeleteUserAvatarFilesUseCase {
  constructor(
    @Inject(StorageService)
    private readonly storageService: StorageService,
  ) {}

  async execute(input: DeleteUserAvatarFilesInput): Promise<void> {
    for (const key of input.keys) {
      await this.storageService.deleteByKey(key)
    }
  }
}
