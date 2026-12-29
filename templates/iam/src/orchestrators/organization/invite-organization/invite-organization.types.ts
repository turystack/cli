// turystack:file-if company_invite_only
import type { Organization } from '@/entities/organization/index.js'
import type { InviteFirstOwnerOrchestratorInput, InviteFirstOwnerOrchestratorOptions } from '@/orchestrators/invitation/invite-first-owner/index.js'

export type InviteOrganizationOrchestratorInput = Pick<Organization, 'name'> &
  Omit<InviteFirstOwnerOrchestratorInput, 'organization_id'>

export type InviteOrganizationOrchestratorOptions =
  InviteFirstOwnerOrchestratorOptions
