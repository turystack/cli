import type { IamUserReader } from '@/database.readers.js'
import type { User } from '@/entities/user/index.js'

export type FindUserInput =
// turystack:if email_required
  | {
      email: User['email']
    }
// turystack:end
// turystack:if email_proof && !email_required
  | {
      email: NonNullable<User['email']>
    }
// turystack:end
// turystack:if phone_proof
  | {
      // Address or number.
      identifier: string
    }
// turystack:end
  | {
      user_id: User['user_id']
    }

export type FindUserOptions = {
  reader: IamUserReader
}
