// turystack:file-if workspaces
import type { z } from 'zod'

import type { Pagination, Sort } from '@turystack/query-dsl'

import type { workspaceInputSchema } from '@/entities/workspace/workspace.schema.js'

export type WorkspaceInput = z.infer<typeof workspaceInputSchema>

export type WorkspaceListQuery = {
  pagination: Pagination
  sort: Sort<'created_at' | 'name'>
}
