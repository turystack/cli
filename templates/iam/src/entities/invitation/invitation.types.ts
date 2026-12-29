import type { z } from 'zod'

import type { Ids, List, Pagination, Search, Sort } from '@turystack/query-dsl'

import type {
  invitationStatusSchema,
  invitationTokenSchema,
} from '@/entities/invitation/invitation.schema.js'
import type { roleSchema } from '@/entities/role/role.schema.js'
// turystack:if workspaces
import type { workspaceSchema } from '@/entities/workspace/workspace.schema.js'
// turystack:end

export type InvitationStatus = z.infer<typeof invitationStatusSchema>

export type InvitationToken = z.infer<typeof invitationTokenSchema>

export type InvitationListQuery = {
  pagination: Pagination
  role_id?: Ids<'rol'>
// turystack:if invite_to_email && invite_to_phone
  search?: Search<'email' | 'phone'>
  sort: Sort<'created_at' | 'email' | 'expires_at' | 'phone' | 'status'>
// turystack:end
// turystack:if invite_to_email && !invite_to_phone
  search?: Search<'email'>
  sort: Sort<'created_at' | 'email' | 'expires_at' | 'status'>
// turystack:end
// turystack:if invite_to_phone && !invite_to_email
  search?: Search<'phone'>
  sort: Sort<'created_at' | 'expires_at' | 'phone' | 'status'>
// turystack:end
  status?: List<InvitationStatus>
}

export type OfferedRole = Pick<z.infer<typeof roleSchema>, 'key' | 'name'> & {
  // A removed role still comes with the invitation that offered it.
  deleted_at?: Date | null
}

// turystack:if workspaces
// What a read of an invitation loads beside it: the role and workspace the console shows.
// turystack:else
// What a read of an invitation loads beside it: the role the console shows.
// turystack:end
export type InvitationRelations = {
  role: OfferedRole | null
// turystack:if workspaces
  workspace: {
    name: string
    workspace_id: z.infer<typeof workspaceSchema>['workspace_id']
  } | null
// turystack:end
}
