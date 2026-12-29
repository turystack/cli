// turystack:file-if workspaces
import type { IamSessionReader } from '@/database.readers.js'
import type { Session } from '@/entities/session/index.js'

export type ChangeSessionWorkspaceInput = {
  workspace_id: NonNullable<Session['workspace_id']>
}

export type ChangeSessionWorkspaceOptions = {
  reader: IamSessionReader
}
