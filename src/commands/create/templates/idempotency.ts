import type { GeneratedFiles } from '../../../workspace/fs.js'
import type { Features } from '../questions/features.js'
import { LOCAL_AWS_REGION } from './local-aws.js'

// turystack-proof:pattern-data — this file emits a repository as source text.

/** The API's DynamoDB table, as `@turystack/nestjs-idempotency/table` names it. */
export const IDEMPOTENCY_TABLE = 'idempotent-requests'

/** The table of a stage. */
export function idempotencyTable(stage: string, project: string): string {
  return `${stage}-${project}-${IDEMPOTENCY_TABLE}`
}

/** Its registration in the platform module, on the storage the project chose. */
export function renderIdempotencyModule(
  features: Features,
  project: string,
): string {
  if (features.has('redis')) {
    return `    // A creation repeated with the same Idempotency-Key answers the first one's
    // result: the keys live in Redis.
    IdempotencyModule.register((config) => ({
      adapter: 'redis',
      redis: {
        url: config.get('REDIS_URL'),
      },
    })),`
  }

  return `    // A creation repeated with the same Idempotency-Key answers the first one's
    // result: the keys live in a DynamoDB table of their own, one per stage.
    IdempotencyModule.register((config) => {
      const localEndpoint = config.get('AWS_ENDPOINT_URL')
      const tablePrefix = \`\${config.get('STAGE')}-${project}-\`

      if (!localEndpoint) {
        return {
          dynamodb: {
            tablePrefix,
          },
        }
      }

      // Floci, with the emulator's keys and never the machine's.
      const localClient = new DynamoDBClient({
        credentials: LOCAL_CREDENTIALS,
        endpoint: localEndpoint,
        region: '${LOCAL_AWS_REGION}',
      })

      return {
        dynamodb: {
          client: localClient,
          tablePrefix,
        },
      }
    }),`
}

/** `apps/api/src/idempotency`: what makes every creation idempotent, with nothing to write on a route. */
export function generateIdempotencyFiles(scope: string): GeneratedFiles {
  return {
    'src/idempotency/idempotent-creation.interceptor.test.ts': `import {
  Controller,
  HttpCode,
  type INestApplication,
  Module,
  Post,
} from '@nestjs/common'
import { APP_INTERCEPTOR, NestFactory } from '@nestjs/core'
import { IdempotencyModule } from '@turystack/nestjs-idempotency'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { IdempotentCreationInterceptor } from '@/idempotency/idempotent-creation.interceptor.js'

const createRole = vi.fn()

@Controller('roles')
class RoleController {
  @Post()
  create() {
    return createRole()
  }

  @Post('preview')
  @HttpCode(200)
  preview() {
    return createRole()
  }
}

@Module({
  controllers: [
    RoleController,
  ],
  imports: [
    IdempotencyModule.register({
      adapter: 'memory',
    }),
  ],
  providers: [
    {
      provide: APP_INTERCEPTOR,
      useClass: IdempotentCreationInterceptor,
    },
  ],
})
class RoleModule {}

describe('IdempotentCreationInterceptor', () => {
  let app: INestApplication
  let address: string
  let userId: string | undefined

  beforeEach(async () => {
    let created = 0

    userId = 'usr_1'
    createRole.mockReset()
    createRole.mockImplementation(async () => {
      created += 1

      return {
        created_at: new Date('2026-12-26T12:00:00.000Z'),
        role_id: \`rol_\${created}\`,
      }
    })
    app = await NestFactory.create(RoleModule, {
      logger: false,
    })
    app.use((request: { user?: object }, _response: object, next: () => void) => {
      if (userId) {
        request.user = {
          user_id: userId,
        }
      }

      next()
    })
    await app.listen(0, '127.0.0.1')
    address = await app.getUrl()
  })

  afterEach(async () => {
    await app.close()
  })

  async function post(path: string, key?: string, body: object = {}) {
    const response = await fetch(\`\${address}/\${path}\`, {
      body: JSON.stringify(body),
      headers: {
        'content-type': 'application/json',
        ...(key && {
          'idempotency-key': key,
        }),
      },
      method: 'POST',
    })

    return {
      body: await response.json(),
      status: response.status,
    }
  }

  it('answers a repeated creation with the first result, and creates once', async () => {
    const first = await post('roles', 'key-1')
    const repeated = await post('roles', 'key-1')

    expect(first).toEqual({
      body: {
        created_at: '2026-12-26T12:00:00.000Z',
        role_id: 'rol_1',
      },
      status: 201,
    })
    expect(repeated).toEqual(first)
    expect(createRole).toHaveBeenCalledTimes(1)
  })

  it('creates once when the two arrive together', async () => {
    const [first, second] = await Promise.all([
      post('roles', 'key-1'),
      post('roles', 'key-1'),
    ])

    expect(second).toEqual(first)
    expect(createRole).toHaveBeenCalledTimes(1)
  })

  it('refuses the key of another request', async () => {
    await post('roles', 'key-1', {
      name: 'Finance',
    })
    const reused = await post('roles', 'key-1', {
      name: 'Support',
    })

    expect(reused.status).toBeGreaterThanOrEqual(400)
    expect(createRole).toHaveBeenCalledTimes(1)
  })

  it('runs again after a failure', async () => {
    createRole.mockRejectedValueOnce(new Error('refused'))

    const failed = await post('roles', 'key-1')
    const repeated = await post('roles', 'key-1')

    expect(failed.status).toBe(500)
    expect(repeated.status).toBe(201)
    expect(createRole).toHaveBeenCalledTimes(2)
  })

  it('keeps the keys of two people apart', async () => {
    await post('roles', 'key-1')
    userId = 'usr_2'
    await post('roles', 'key-1')

    expect(createRole).toHaveBeenCalledTimes(2)
  })

  it.each([
    [
      'without a key',
      'roles',
      undefined,
      'usr_1',
    ],
    [
      'with nobody signed in',
      'roles',
      'key-1',
      undefined,
    ],
    [
      'on a route that creates nothing',
      'roles/preview',
      'key-1',
      'usr_1',
    ],
  ])('runs every time %s', async (_case, path, key, caller) => {
    userId = caller
    await post(path, key)
    await post(path, key)

    expect(createRole).toHaveBeenCalledTimes(2)
  })
})
`,
    'src/idempotency/idempotent-creation.interceptor.ts': `import {
  type CallHandler,
  type ExecutionContext,
  HttpStatus,
  Inject,
  Injectable,
  type NestInterceptor,
} from '@nestjs/common'
import type { RequestProfile } from '${scope}/iam'
import { IdempotencyService } from '@turystack/nestjs-idempotency'
import type { Request, Response } from 'express'
import { from, lastValueFrom, type Observable } from 'rxjs'

type ProfiledRequest = Request & {
  user?: RequestProfile
}

/**
 * Runs a creation — a route that answers 201 — once per \`Idempotency-Key\`
 * and person. Outermost of the interceptors, so what it keeps is the answer
 * as it left, already held to the route's schema.
 */
@Injectable()
export class IdempotentCreationInterceptor implements NestInterceptor {
  constructor(
    @Inject(IdempotencyService)
    private readonly idempotencyService: IdempotencyService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp()
    const request = http.getRequest<ProfiledRequest>()
    const response = http.getResponse<Response>()
    const idempotencyKey = request.header('idempotency-key')
    const profile = request.user
    const isCreation = response.statusCode === HttpStatus.CREATED

    if (!(isCreation && idempotencyKey && profile)) {
      return next.handle()
    }

    return from(
      this.idempotencyService.run(
        \`\${profile.user_id}:\${request.path}:\${idempotencyKey}\`,
        () => lastValueFrom(next.handle()),
        {
          payload: {
            body: request.body,
            query: request.query,
          },
        },
      ),
    )
  }
}
`,
  }
}
