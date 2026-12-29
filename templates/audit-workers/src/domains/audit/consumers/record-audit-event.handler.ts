import { Inject, Module } from '@nestjs/common'

import { systemReader } from '@turystack/nestjs-context'
import { Handler, Serverless } from '@turystack/nestjs-events/workers'

import {
  AUDIT_TRAIL_HANDLER_OPTIONS,
  AuditWorkerModule,
  type RecordAuditEventInput,
  RecordAuditEventUseCase,
} from '__SCOPE__/audit'

import { AppWorkersModule } from '@/workers.module.js'

// Every event of the project reaches this one queue: up to 100 records per
// invocation, gathered for at most a second, so the history keeps up with the bus.
@Handler('eventbridge-sqs', AUDIT_TRAIL_HANDLER_OPTIONS, {
  queue: {
    batchSize: 100,
    batchWindow: '1 second',
  },
})
class RecordAuditEventHandler {
  constructor(
    @Inject(RecordAuditEventUseCase)
    private readonly recordAuditEventUseCase: RecordAuditEventUseCase,
  ) {}

  async execute(event: RecordAuditEventInput['event']): Promise<void> {
    await this.recordAuditEventUseCase.execute(
      {
        event,
      },
      {
        reader: systemReader(),
      },
    )
  }
}

@Module({
  imports: [
    AppWorkersModule,
    AuditWorkerModule,
  ],
  providers: [
    RecordAuditEventHandler,
  ],
})
class RecordAuditEventModule {}

export const handler = Serverless.create(RecordAuditEventModule)
