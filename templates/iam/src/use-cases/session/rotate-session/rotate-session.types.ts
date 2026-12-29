import type { IamSessionReader } from '@/database.readers.js'
import type { RefreshTokenHash, Session } from '@/entities/session/index.js'

export type RotateSessionInput = Pick<Session, 'expires_at'> & {
  // The client the refresh was asked for: a session of another one is refused.
  client?: Session['client']
  next_refresh_token_hash: RefreshTokenHash
  refresh_token_hash: RefreshTokenHash
}

export type RotateSessionOutcome =
  | {
      outcome: 'refused'
    }
  | ({
      outcome: 'replayed' | 'rotated'
      client_id: Session['client']
    } & Pick<Session, 'session_id' | 'user_id'>)

export type RotateSessionOptions = {
  reader: IamSessionReader
}
