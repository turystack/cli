import type { IamSessionReader } from '@/database.readers.js'
import type { RefreshTokenHash, Session } from '@/entities/session/index.js'

export type CreateSessionInput = Pick<
  Session,
  | 'client'
  | 'expires_at'
  | 'ip_address'
  | 'method'
  | 'user_agent'
  | 'user_id'
> & {
  refresh_token_hash: RefreshTokenHash
}

export type CreateSessionOptions = {
  reader: IamSessionReader
}
