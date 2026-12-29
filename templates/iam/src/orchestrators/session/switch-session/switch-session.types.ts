// turystack:file-if company
import type { ReaderOf } from '@turystack/nestjs-context'

import type { OrganizationKind } from '@/entities/organization/index.js'
import type { Session } from '@/entities/session/index.js'

export type SwitchSessionOrchestratorInput = Pick<
  Session,
  'organization_id' | 'session_id' | 'user_id'
> & {
  organization_id: NonNullable<Session['organization_id']>
  organization_kind: OrganizationKind | null
}

export type SwitchSessionOrchestratorOptions = {
  reader: ReaderOf<'person'>
}
