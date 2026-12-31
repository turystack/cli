// turystack:file-if company && sign_up_email_code || company && sign_up_form && sign_up_phone_code
import type { IamUserReader } from '@/database.readers.js'
import type { SignUpContacts } from '@/entities/user/index.js'

export type VerifySignUpUserInput = SignUpContacts

export type VerifySignUpUserOptions = {
  reader: IamUserReader
}
