// turystack:file-if sign_in_code || invitation_code || sign_in_social || company && sign_up_email_code || company && sign_up_form && sign_up_phone_code
import type { IamUserReader } from '@/database.readers.js'
import type { User } from '@/entities/user/index.js'

export type ChangeUserLastSignInInput = {
  user_id: User['user_id']
}

export type ChangeUserLastSignInOptions = {
  reader: IamUserReader
}
