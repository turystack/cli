import type { ReaderOf } from '@turystack/nestjs-context'

import type { User } from '@/entities/user/index.js'

export type GetUserImpactInput = Pick<User, 'user_id'> & {
  action: 'delete_account'
  // What holds the account, counted by whoever sees everyone.
  blocking: {
    code: string
    count: number
  }[]
}

export type GetUserImpactOptions = {
  reader: ReaderOf<'person' | 'system'>
}
