// turystack:file-if company
import type { IamSessionReader } from '@/database.readers.js'
import type { Session } from '@/entities/session/index.js'

export type ChangeSessionScopeInput = Pick<
  Session,
// turystack:if workspaces
  'organization_id' | 'session_id' | 'user_id' | 'workspace_id'
// turystack:else
  'organization_id' | 'session_id' | 'user_id'
// turystack:end
>

export type ChangeSessionScopeOptions = {
  reader: IamSessionReader
}
