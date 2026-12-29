import type { IamOtpReader } from '@/database.readers.js'
import type { Otp } from '@/entities/otp/index.js'
import type { User } from '@/entities/user/index.js'

export type CreateOtpInput = Pick<Otp, 'purpose' | 'target'> & (
    | {
        locale: User['locale']
// turystack:if contact_code
        // Null at a sign-up: the account opens once the code proves the contact.
        user_id: Otp['user_id']
// turystack:else
        user_id: User['user_id']
// turystack:end
      }
    | {
        // No account holds the target.
        user_id: null
      }
  )

export type CreateOtpOptions = {
  reader: IamOtpReader
}
