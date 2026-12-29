import { systemReader } from '@turystack/nestjs-context'
import { fakeRepository } from '@turystack/nestjs-database/testing'
import { StorageService } from '@turystack/nestjs-storage'
import {
  type DatabaseCase,
  withDatabase,
} from '@turystack/nestjs-testing/database'
import { describe, expect, it, vi } from 'vitest'

import { databaseRelations, databaseSchema } from '__SCOPE__/database'

import { iamExceptions } from '@/support/iam.exceptions.js'

import { iamTables } from '@/database.tables.js'
import { mockUser, mockUserContacts } from '@/entities/user/index.js'
import { CreateUserAvatarFileUseCase } from '@/use-cases/user/create-user-avatar-file/index.js'

const BASE = 'https://files.acme.test'
const USER_ID = 'usr_00UTbTGAj02vptbQdLyYx7M8'
const FOLDER = `users/${USER_ID}/user-avatar/${USER_ID}`
const UPLOAD_KEY = `temp/${USER_ID}/user-avatar/nova.png`

const SYSTEM = {
  reader: systemReader(),
}

function storing() {
  return {
    commitUpload: vi.fn(
      async ({ sourceKey, targetId }: Record<string, string>) => {
        const key = `users/${targetId}/user-avatar/${targetId}/${sourceKey?.split('/').at(-1)}`

        return {
          key,
          url: `${BASE}/${key}`,
        }
      },
    ),
  }
}

function creating(avatarUrl: string | null) {
  const storageService = storing()

  return {
    createUserAvatarFile: new CreateUserAvatarFileUseCase(
      fakeRepository<'iam_user'>({
        findByIdOrThrow: mockUser({
          avatar_url: avatarUrl,
        }),
      }),
      storageService as unknown as StorageService,
    ),
    storageService,
  }
}

describe('CreateUserAvatarFileUseCase', () => {
  it('stores the upload in the person’s own folder, leaving it and the photo held to be deleted', async () => {
    const { createUserAvatarFile, storageService } = creating(`${BASE}/${FOLDER}/antiga.png`)

    await expect(
      createUserAvatarFile.execute(
        {
          upload_key: UPLOAD_KEY,
          user_id: USER_ID,
        },
        SYSTEM,
      ),
    ).resolves.toEqual({
      avatar_url: `${BASE}/${FOLDER}/nova.png`,
      committed_keys: [`${FOLDER}/nova.png`],
      replaced_keys: [UPLOAD_KEY, `${FOLDER}/antiga.png`],
    })
    expect(storageService.commitUpload).toHaveBeenCalledWith({
      context: 'user_avatar',
      ownerId: USER_ID,
      secondaryTargetId: USER_ID,
      sourceKey: UPLOAD_KEY,
      targetId: USER_ID,
    })
  })

  it.each([
    ['a first photo', null],
    ['the same upload sent twice', `${BASE}/${FOLDER}/nova.png`],
  ])('leaves only the upload to be deleted with %s', async (_, held) => {
    const { createUserAvatarFile } = creating(held)

    await expect(
      createUserAvatarFile.execute(
        {
          upload_key: UPLOAD_KEY,
          user_id: USER_ID,
        },
        SYSTEM,
      ),
    ).resolves.toMatchObject({
      replaced_keys: [UPLOAD_KEY],
    })
  })

  it.each([
    ['the photo held', `${BASE}/${FOLDER}/antiga.png`, [`${FOLDER}/antiga.png`]],
    ['nothing where there was none', null, []],
  ])('stores nothing with null, leaving %s to be deleted', async (_, held, replaced) => {
    const { createUserAvatarFile, storageService } = creating(held)

    await expect(
      createUserAvatarFile.execute(
        {
          upload_key: null,
          user_id: USER_ID,
        },
        SYSTEM,
      ),
    ).resolves.toEqual({
      avatar_url: null,
      committed_keys: [],
      replaced_keys: replaced,
    })
    expect(storageService.commitUpload).not.toHaveBeenCalled()
  })
})

describe('CreateUserAvatarFileUseCase, on the database', () => {
  const storageService = storing()
  const databaseTest = withDatabase({
    providers: [
      CreateUserAvatarFileUseCase,
      {
        provide: StorageService,
        useValue: storageService,
      },
    ],
    relationsResolver: databaseRelations,
    schemaResolver: databaseSchema,
    tables: iamTables,
  })

  let database: DatabaseCase

  databaseTest.beforeEach(async ({ database: caseDatabase }) => {
    database = caseDatabase
    storageService.commitUpload.mockClear()
  })

  databaseTest('reads the photo the account holds', async () => {
    const ana = await database.repository('iam_user').insert(
      {
        ...mockUserContacts('ana@acme.test'),
        name: 'Ana Ribeiro',
      },
      SYSTEM,
    )
    const heldKey = `users/${ana.user_id}/user-avatar/${ana.user_id}/antiga.png`

    await database.repository('iam_user').updateById(
      ana.user_id,
      {
        avatar_url: `${BASE}/${heldKey}`,
      },
      SYSTEM,
    )

    await expect(
      database.get(CreateUserAvatarFileUseCase).execute(
        {
          upload_key: null,
          user_id: ana.user_id,
        },
        SYSTEM,
      ),
    ).resolves.toMatchObject({
      replaced_keys: [heldKey],
    })
  })

  databaseTest(
    'answers not found for an account that does not exist, before touching the storage',
    async () => {
      await expect(
        database.get(CreateUserAvatarFileUseCase).execute(
          {
            upload_key: UPLOAD_KEY,
            user_id: USER_ID,
          },
          SYSTEM,
        ),
      ).rejects.toThrow(iamExceptions.userNotFound)
      expect(storageService.commitUpload).not.toHaveBeenCalled()
    },
  )
})
