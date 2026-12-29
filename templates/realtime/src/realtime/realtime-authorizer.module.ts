import type { DynamicModule } from '@nestjs/common'

// turystack:if audit
import { auditTables } from '__SCOPE__/audit'
// turystack:end
import { databaseRelations, databaseSchema } from '__SCOPE__/database'
import { FindAccessProfileUseCase, iamTables } from '__SCOPE__/iam'
import { AccessModule } from '@turystack/nestjs-access'
import { envSchema, readEnvironment } from '@turystack/nestjs-config'
import { ContextModule } from '@turystack/nestjs-context'
import { DatabaseModule } from '@turystack/nestjs-database'
import { LoggerModule } from '@turystack/nestjs-logger'

class RealtimeAuthorizerModule {}

// The function is handed these keys alone, so it does not read the workers' schema.
function readAuthorizerEnvironment() {
  return readEnvironment({
    envFilePath: false,
    schema: envSchema(
      'NODE_ENV',
      'STAGE',
      'LOG_LEVEL',
      'DATABASE_URL',
      'ACCESS_SECRET',
    ),
  })
}

// A function, so the environment is read on the first invocation and not on import.
export function realtimeAuthorizerModule(): DynamicModule {
  const environment = readAuthorizerEnvironment()

  return {
    imports: [
      AccessModule.register({
        permissions: {},
        profileResolver: FindAccessProfileUseCase,
        secret: environment.ACCESS_SECRET,
      }),
      ContextModule.register(),
      LoggerModule.register({
        adapter: 'cloudwatch',
        cloudwatch: {
          mode: 'stdout',
          service: 'workers',
          stage: environment.STAGE,
        },
        level: environment.LOG_LEVEL,
      }),
      DatabaseModule.register(
        {
          adapter: 'postgresql',
          postgresql: {
            url: environment.DATABASE_URL,
          },
          relationsResolver: databaseRelations,
          schemaResolver: databaseSchema,
        },
        {
// turystack:if audit
          tables: {
            ...auditTables,
            ...iamTables,
          },
// turystack:else
          tables: iamTables,
// turystack:end
        },
      ),
    ],
    module: RealtimeAuthorizerModule,
  }
}
