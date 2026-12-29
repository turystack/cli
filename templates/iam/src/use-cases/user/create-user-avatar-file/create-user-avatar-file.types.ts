import type { IamUserReader } from '@/database.readers.js'
import type { User } from '@/entities/user/index.js'

export type CreateUserAvatarFileInput = {
  // The key of a fresh upload; null takes the photo away.
  upload_key: string | null
  user_id: User['user_id']
}

export type CreateUserAvatarFileOptions = {
  reader: IamUserReader
}

export type CreateUserAvatarFileOutput = {
  avatar_url: User['avatar_url']
  // What a refused write leaves behind.
  committed_keys: string[]
  // What the write leaves behind once it is done.
  replaced_keys: string[]
}
