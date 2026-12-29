import type { IamSessionReader } from '@/database.readers.js'
import type { Session, SessionListQuery } from '@/entities/session/index.js'

export type ListSessionsInput = {
  query: SessionListQuery
  session_id?: Session['session_id']
  user_id: Session['user_id']
}

export type ListSessionsOptions = {
  reader: IamSessionReader
}
