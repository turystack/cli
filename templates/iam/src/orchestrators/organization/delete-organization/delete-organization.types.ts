// turystack:file-if company
import type { ReaderOf } from '@turystack/nestjs-context'

import type { Organization } from '@/entities/organization/index.js'
import type { Session } from '@/entities/session/index.js'

export type DeleteOrganizationOrchestratorInput = Pick<Organization, 'organization_id'> & {
  organization_kind: Organization['kind']
  session_id?: Session['session_id'] | undefined
  user_id: Session['user_id']
}

export type DeleteOrganizationOrchestratorOptions = {
  reader: ReaderOf<'operator' | 'system' | 'team'>
}
