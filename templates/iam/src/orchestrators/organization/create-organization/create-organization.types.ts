// turystack:file-if company && open_sign_up
import type { ReaderOf } from '@turystack/nestjs-context'

import type { Organization } from '@/entities/organization/index.js'
import type { User } from '@/entities/user/index.js'

export type CreateOrganizationOrchestratorInput = Pick<Organization, 'name'> & {
  user_id: User['user_id']
}

export type CreateOrganizationOrchestratorOptions = {
  reader: ReaderOf<'operator' | 'person' | 'system' | 'team'>
}
