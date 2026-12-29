// turystack:file-if company
import { defineEvent, eventIdentifierSchema } from '@turystack/nestjs-events'

import {
  organizationEventDataSchema,
  organizationUpdatedEventDataSchema,
} from '@/entities/organization/organization.schema.js'

const organizationEventSchema = organizationEventDataSchema
  .extend({
    identifier: eventIdentifierSchema,
  })
  .strict()

export const OrganizationCreated = defineEvent('iam.organization_created', organizationEventSchema, {
  identifier: (organization) => [organization.organization_id],
})

export const OrganizationUpdated = defineEvent(
  'iam.organization_updated',
  organizationUpdatedEventDataSchema
    .extend({
      identifier: eventIdentifierSchema,
    })
    .strict(),
)

export const OrganizationSuspended = defineEvent(
  'iam.organization_suspended',
  organizationEventSchema,
)

export const OrganizationReinstated = defineEvent(
  'iam.organization_reinstated',
  organizationEventSchema,
)

export const OrganizationDeleted = defineEvent(
  'iam.organization_deleted',
  organizationEventSchema,
)
