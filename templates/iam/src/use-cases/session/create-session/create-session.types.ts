import type { IamSessionReader } from '@/database.readers.js'
import type { RefreshTokenHash, Session } from '@/entities/session/index.js'

export type CreateSessionInput = Pick<
  Session,
  | 'client'
  | 'expires_at'
  | 'ip_address'
  | 'method'
  | 'organization_id'
  | 'user_agent'
  | 'user_id'
// turystack:if workspaces
  | 'workspace_id'
// turystack:end
> & {
  refresh_token_hash: RefreshTokenHash
}

export type CreateSessionOptions = {
  reader: IamSessionReader
}
