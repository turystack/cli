// turystack:file-if company
import type { IamSessionReader } from '@/database.readers.js'
import type { Session } from '@/entities/session/index.js'

export type ChangeSessionOrganizationInput = {
  organization_id: NonNullable<Session['organization_id']>
}

export type ChangeSessionOrganizationOptions = {
  reader: IamSessionReader
}
