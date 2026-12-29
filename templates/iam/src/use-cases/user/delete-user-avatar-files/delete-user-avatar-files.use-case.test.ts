import type { StorageService } from '@turystack/nestjs-storage'
import { describe, expect, it, vi } from 'vitest'

import { DeleteUserAvatarFilesUseCase } from '@/use-cases/user/delete-user-avatar-files/index.js'

function deleting() {
  const storageService = {
    deleteByKey: vi.fn(async () => undefined),
  }

  return {
    deleteFiles: new DeleteUserAvatarFilesUseCase(
      storageService as unknown as StorageService,
    ),
    storageService,
  }
}

describe('DeleteUserAvatarFilesUseCase', () => {
  it('deletes each file, and nothing else', async () => {
    const { deleteFiles, storageService } = deleting()

    await deleteFiles.execute({
      keys: ['temp/a.png', 'users/b.png'],
    })

    expect(storageService.deleteByKey.mock.calls).toEqual([
      ['temp/a.png'],
      ['users/b.png'],
    ])
  })

  it('asks the storage nothing without a file', async () => {
    const { deleteFiles, storageService } = deleting()

    await deleteFiles.execute({
      keys: [],
    })

    expect(storageService.deleteByKey).not.toHaveBeenCalled()
  })
})
