import type { IamUserReader } from '@/database.readers.js'
import type { CreateUserAvatarFileInput } from '@/use-cases/user/create-user-avatar-file/index.js'
import type { UpdateUserInput } from '@/use-cases/user/update-user/index.js'

export type UpdateUserProfileOrchestratorInput = Omit<
  UpdateUserInput,
  'avatar_url'
> & {
  avatar_upload_key?: CreateUserAvatarFileInput['upload_key']
}

export type UpdateUserProfileOrchestratorOptions = {
  reader: IamUserReader
}
