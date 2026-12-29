import {
  createExceptions,
  type InferCreateExceptions,
} from '@turystack/exceptions'

/** The codes this domain answers with, each under the `audit.` prefix. */
export const auditExceptions = createExceptions((exceptions) =>
  exceptions.module('audit', {
    notFound: [
      'audit_event_not_found',
    ],
  }),
)

export type AuditExceptionCode = InferCreateExceptions<typeof auditExceptions>
