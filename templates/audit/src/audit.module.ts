import { Global, Module } from '@nestjs/common'

import { auditProviders } from '@/support/audit.providers.js'

/** The Audit domain wired: the history's reads. */
@Global()
@Module({
  exports: [
    ...auditProviders,
  ],
  providers: [
    ...auditProviders,
  ],
})
export class AuditModule {}
