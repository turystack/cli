import { describe, expect, it, vi } from 'vitest'

import { systemReader } from '@turystack/nestjs-context'

import { iamExceptions } from '@/support/iam.exceptions.js'

import { mockUser } from '@/entities/user/index.js'
import { UpdateUserProfileOrchestrator } from '@/orchestrators/user/update-user-profile/index.js'
import type { CreateUserAvatarFileOutput } from '@/use-cases/user/create-user-avatar-file/index.js'

const USER_ID = 'usr_00UTbTGAj02vptbQdLyYx7M8'
const FOLDER = `users/${USER_ID}/user-avatar/${USER_ID}`
const UPLOAD_KEY = `temp/${USER_ID}/user-avatar/nova.png`
const AVATAR_URL = `https://files.acme.test/${FOLDER}/nova.png`

const SYSTEM = {
  reader: systemReader(),
}

const AVATAR_FILE_CREATED: CreateUserAvatarFileOutput = {
  avatar_url: AVATAR_URL,
  committed_keys: [`${FOLDER}/nova.png`],
  replaced_keys: [UPLOAD_KEY, `${FOLDER}/antiga.png`],
}

function step<Value>(value: Value) {
  return {
    execute: vi.fn(async (..._input: unknown[]) => value),
  }
}

function updating(avatarFileCreated: CreateUserAvatarFileOutput = AVATAR_FILE_CREATED) {
  const userUpdated = mockUser({
    avatar_url: avatarFileCreated.avatar_url,
  })
  const createUserAvatarFile = step(avatarFileCreated)
  const updateUser = step(userUpdated)
  const deleteUserAvatarFiles = step(undefined)

  return {
    deleteUserAvatarFiles,
    createUserAvatarFile,
    updateUser,
    updateUserProfile: new UpdateUserProfileOrchestrator(
      createUserAvatarFile as never,
      updateUser as never,
      deleteUserAvatarFiles as never,
    ),
    userUpdated,
  }
}

describe('UpdateUserProfileOrchestrator', () => {
  it('writes the address of the photo it stored, then deletes the files the write replaced', async () => {
    const step = updating()

    await expect(
      step.updateUserProfile.execute(
        {
          avatar_upload_key: UPLOAD_KEY,
          name: 'Ana Rocha',
          user_id: USER_ID,
        },
        SYSTEM,
      ),
    ).resolves.toBe(step.userUpdated)

    expect(step.createUserAvatarFile.execute).toHaveBeenCalledWith(
      {
        upload_key: UPLOAD_KEY,
        user_id: USER_ID,
      },
      SYSTEM,
    )
    expect(step.updateUser.execute).toHaveBeenCalledWith(
      {
        avatar_url: AVATAR_URL,
        name: 'Ana Rocha',
        user_id: USER_ID,
      },
      SYSTEM,
    )
    expect(step.deleteUserAvatarFiles.execute.mock.calls).toEqual([
      [
        {
          keys: AVATAR_FILE_CREATED.replaced_keys,
        },
      ],
    ])
    expect(
      step.updateUser.execute.mock.invocationCallOrder[0],
    ).toBeLessThan(
      step.deleteUserAvatarFiles.execute.mock.invocationCallOrder[0] ?? 0,
    )
  })

  it('takes the photo away with null', async () => {
    const step = updating({
      avatar_url: null,
      committed_keys: [],
      replaced_keys: [`${FOLDER}/antiga.png`],
    })

    await step.updateUserProfile.execute(
      {
        avatar_upload_key: null,
        user_id: USER_ID,
      },
      SYSTEM,
    )

    expect(step.updateUser.execute).toHaveBeenCalledWith(
      {
        avatar_url: null,
        user_id: USER_ID,
      },
      SYSTEM,
    )
    expect(step.deleteUserAvatarFiles.execute).toHaveBeenCalledWith({
      keys: [`${FOLDER}/antiga.png`],
    })
  })

  it('leaves the storage alone when no photo is sent', async () => {
    const step = updating()

    await step.updateUserProfile.execute(
      {
        name: 'Ana Rocha',
        user_id: USER_ID,
      },
      SYSTEM,
    )

    expect(step.updateUser.execute).toHaveBeenCalledWith(
      {
        name: 'Ana Rocha',
        user_id: USER_ID,
      },
      SYSTEM,
    )
    expect(step.createUserAvatarFile.execute).not.toHaveBeenCalled()
    expect(step.deleteUserAvatarFiles.execute).not.toHaveBeenCalled()
  })

  it('writes nothing when the storage refuses the photo', async () => {
    const step = updating()

    step.createUserAvatarFile.execute.mockRejectedValue(new Error('not owned'))

    await expect(
      step.updateUserProfile.execute(
        {
          avatar_upload_key: UPLOAD_KEY,
          user_id: USER_ID,
        },
        SYSTEM,
      ),
    ).rejects.toThrow('not owned')
    expect(step.updateUser.execute).not.toHaveBeenCalled()
  })

  it('deletes only the photo it stored when the write is refused', async () => {
    const step = updating()

    step.updateUser.execute.mockRejectedValue(new iamExceptions.userNotFound())

    await expect(
      step.updateUserProfile.execute(
        {
          avatar_upload_key: UPLOAD_KEY,
          user_id: USER_ID,
        },
        SYSTEM,
      ),
    ).rejects.toThrow(iamExceptions.userNotFound)
    expect(step.deleteUserAvatarFiles.execute.mock.calls).toEqual([
      [
        {
          keys: AVATAR_FILE_CREATED.committed_keys,
        },
      ],
    ])
  })

  it('hands on a failure that is no refusal, deleting nothing', async () => {
    const step = updating()
    const failure = new Error('connection lost')

    step.updateUser.execute.mockRejectedValue(failure)

    await expect(
      step.updateUserProfile.execute(
        {
          avatar_upload_key: UPLOAD_KEY,
          user_id: USER_ID,
        },
        SYSTEM,
      ),
    ).rejects.toBe(failure)
    expect(step.deleteUserAvatarFiles.execute).not.toHaveBeenCalled()
  })
})
