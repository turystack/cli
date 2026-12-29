// turystack:file-if workspaces
import { defineEvent, eventIdentifierSchema } from '@turystack/nestjs-events'

import {
  workspaceEventDataSchema,
  workspaceUpdatedEventDataSchema,
} from '@/entities/workspace/workspace.schema.js'

const workspaceEventSchema = workspaceEventDataSchema
  .extend({
    identifier: eventIdentifierSchema,
  })
  .strict()

export const WorkspaceCreated = defineEvent('iam.workspace_created', workspaceEventSchema, {
  identifier: (workspace) => [workspace.workspace_id],
})

export const WorkspaceUpdated = defineEvent(
  'iam.workspace_updated',
  workspaceUpdatedEventDataSchema
    .extend({
      identifier: eventIdentifierSchema,
    })
    .strict(),
)

export const WorkspaceDeleted = defineEvent(
  'iam.workspace_deleted',
  workspaceEventSchema,
)
