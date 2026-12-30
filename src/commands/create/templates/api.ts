import {
  APP_MODULE,
  type ApiModule,
  AUDIENCE_MODULES_MARKER,
  apiModuleOf,
  type ControllerImport,
  MODULES_MARKER,
  renderAudienceModule,
  renderPlatformModule,
  SERVER_MODULE,
} from '../../../workspace/api-modules.js'
import { renderBiomeConfig } from '../../../workspace/biome.js'
import {
  API_ENV_NAMES,
  originEnvName,
  REALTIME_ENV_NAMES,
} from '../../../workspace/env-names.js'
import type { GeneratedFiles } from '../../../workspace/fs.js'
import {
  LOCALE_TAGS,
  type SupportedLocale,
} from '../../../workspace/locales.js'
import { marketOf } from '../../../workspace/market.js'
import { pascalCase, titleCase } from '../../../workspace/names.js'
import { PORTLESS_DEV, portlessScripts } from '../../../workspace/portless.js'
import { REDIS_ENV } from '../../add/redis/redis-template.js'
import type { Features } from '../questions/features.js'
import { E2E_SCRIPTS, generateApiE2eFiles } from './api-e2e.js'
import { resolveTree } from './conditions.js'
import { generateApiI18nFiles, generateNoticeSubjects } from './i18n.js'
import { iamApiSources } from './iam/api-sources.js'
import {
  generateIdempotencyFiles,
  renderIdempotencyModule,
} from './idempotency.js'
import { LOCAL_AWS_REGION } from './local-aws.js'
import { REALTIME_OPTIONS } from './notices.js'
import { operationIdOf } from './operation-ids.js'
import { socialProvidersOf, unusedSocialEnvNames } from './social-providers.js'
import { contactTokensOf } from './template-sources.js'
import { renderManifest, sortedRecord } from './tsconfig.js'

/**
 * The API's own dev server; portless gives it `PORT`, which the config reads.
 *
 * `node_modules` is excluded from the watch: on a fresh install macOS sends
 * metadata events for files nobody changed, and every one restarted the API —
 * which also wipes the sign-in transactions it keeps in memory, so a sign-up
 * started before a restart failed as expired. The workspace's own packages are
 * still watched: their links resolve to `domains/*` and `packages/*`.
 */
const DEV_COMMAND = "tsx watch --exclude '**/node_modules/**' src/main.ts"

/**
 * The mock a Design runs on, from \`src/contract/design.ts\`, watched the same way.
 * It boots no Nest and reads no database, but the route contracts pick from
 * the domains' entity schemas, which resolve to their \`dist\`: what this app
 * depends on is built first, as \`openapi\` builds it.
 */
const DESIGN_COMMAND =
  "tsx watch --exclude '**/node_modules/**' src/contract/design.ts"

/** Builds every workspace package the API depends on, and not the API. */
function dependenciesBuild(scope: string, name: string): string {
  return `pnpm --filter '${scope}/${name}^...' run build`
}

// turystack-proof:pattern-data — this file emits an app as source text.

export type ApiTemplateContext = {
  /** Product audiences, beside the `auth` one every project has. */
  audiences: string[]
  /** The locale a person is stored with when nothing they asked for matches. */
  baseLocale: SupportedLocale
  /** Where the product's people are, ISO alpha-2; Brazil when not said. */
  country?: string
  dependencies: Record<string, string>
  devDependencies: Record<string, string>
  /** The repository's instance number: the ports its local services answer on. */
  instance: number
  /** Every locale the product ships, the base first. */
  locales: readonly SupportedLocale[]
  name: string
  project: string
  /** The npm scope this repository's own packages live under. */
  scope: string
  features: Features
}

/** The audience of the end user where the data is theirs. */
export const CUSTOMER_AUDIENCE = 'customer'

/** The audiences a site calls: the end user's app is only its folder, so it has no origin. */
function sitesOf(audiences: readonly string[]): string[] {
  return audiences.filter((audience) => audience !== CUSTOMER_AUDIENCE)
}

/** What the README says of the notice routes the library serves, by the channels asked. */
function noticeRoutesOf(features: Features): string {
  if (!features.has('notice_preference')) {
    return ''
  }

  const inbox = features.has('notice_in_app')
    ? 'the notices, `notifications` (list, counts, mark read and unread), and '
    : ''

  return ` Each serves
the person's own ${inbox}the
switches of each channel, \`notification-preferences\`: the routes are
\`@turystack/nestjs-notifications\`'s, and
\`src/notifications/notification.audiences.ts\` says who holds which.`
}

function renderConfigSchema(context: ApiTemplateContext): string {
  const scope = context.scope

  const origins = sitesOf(context.audiences)
    .map((audience) => `  ${originEnvName(audience)}: ORIGIN_SCHEMA,`)
    .join('\n')
  const unused = new Set(unusedSocialEnvNames(context.features))
  const catalogued = [
    ...API_ENV_NAMES.filter((name) => !unused.has(name)),
    ...(context.features.has('redis')
      ? [
          REDIS_ENV,
        ]
      : []),
    ...(context.features.has('notice_realtime') ? REALTIME_ENV_NAMES : []),
  ]
    .map((name) => `    '${name}',`)
    .join('\n')

  return `import {
  defineConfigSchema,
  envSchema,
  ORIGIN_SCHEMA,
} from '@turystack/nestjs-config'

/**
 * Every key the catalog in \`@turystack/nestjs-config/env\` names comes from
 * \`envSchema\`: its spelling and its validator are the catalog's. A key the
 * project owns is declared below it with a validator of its own.
 */
export const configSchema = defineConfigSchema({
  ...envSchema(
${catalogued}
  ),
  /**
   * One origin per client application. The registry in \`${scope}/oauth-clients\`
   * holds the callback path; the origin is environment-specific, so it arrives
   * here — and a client with no origin configured is simply not registered,
   * which fails loudly at sign-in instead of quietly accepting a guessed URL.
   */
${origins ? `${origins}\n` : ''}  // turystack:audience-origins
})

declare module '@turystack/nestjs-config' {
  interface ConfigSchemaRegistry {
    schema: typeof configSchema
  }
}
`
}

/** One configured library of the API: its file, and what registers it. */
function renderedPlatformModule(
  name: string,
  imports: readonly string[],
  registration: string,
): [
  string,
  string,
] {
  return [
    apiModuleOf('platform', name).file,
    renderPlatformModule(name, imports, registration),
  ]
}

/** The libraries the API configures, one module each. */
function renderPlatformModules(context: ApiTemplateContext): GeneratedFiles {
  const scope = context.scope
  const audited = context.features.has('audit')
  const realtime = context.features.has('notice_realtime')

  const origins = sitesOf(context.audiences)
    .map(
      (audience) =>
        `        ${JSON.stringify(audience)}: config.get('${originEnvName(audience)}'),`,
    )
    .join('\n')
  const serves = context.features.has('notice_preference')
  const notificationLines = [
    ...(serves
      ? [
          // The worker sends; a message the API ever sent would wear the brand all the same.
          "email: {\nlayout: {\nbrand: emailBrand(),\nstage: config.get('STAGE'),\n},\n},",
        ]
      : []),
    ...(realtime
      ? [
          REALTIME_OPTIONS,
        ]
      : []),
    ...(context.features.has('notice_preference')
      ? [
          'recipients: IamNotificationRecipients,',
        ]
      : []),
    'topics: iamTopics,',
  ].join('\n')
  const notificationOptions =
    realtime || serves
      ? `(config) => ({\n${notificationLines}\n})`
      : `{\n${notificationLines}\n}`

  return Object.fromEntries([
    renderedPlatformModule(
      'access',
      [
        `import { AUDIENCE_ACCESS, FindAccessProfileUseCase, ${context.features.has('company') ? 'organizationRequiredError, ' : ''}sessionProfileIdsSchema } from '${scope}/iam'`,
        "import { AccessModule } from '@turystack/nestjs-access'",
      ],
      `    AccessModule.register((config) => ({
      audiences: AUDIENCE_ACCESS,
      cookiePerClient: true,
// turystack:if company
      // What a route with \`requireOrganization\` answers to a session that
      // acts for no organization.
      organizationRequiredError,
// turystack:end
// turystack:if workspaces
      // The same for a session of one workspace on a route of the whole organization.
      organizationWideRequiredError: organizationRequiredError,
// turystack:end
      permissions: {},
      profileResolver: FindAccessProfileUseCase,
      // The ids of the profile, parsed once per request: a route reads them typed.
      profileSchema: sessionProfileIdsSchema,
      secret: config.get('ACCESS_SECRET'),
      tokenSource: 'both',
    })),`,
    ),
    renderedPlatformModule(
      'config',
      [
        "import { ConfigModule } from '@turystack/nestjs-config'",
        "import { configSchema } from '@/config/config.schema.js'",
      ],
      `    ConfigModule.register({
      envFilePath: '../../.env',
      schema: configSchema,
    }),`,
    ),
    renderedPlatformModule(
      'database',
      [
        `${audited ? `import { auditTables } from '${scope}/audit'\n` : ''}import { databaseRelations, databaseSchema } from '${scope}/database'`,
        `import { iamTables } from '${scope}/iam'`,
        "import { DatabaseModule } from '@turystack/nestjs-database'",
      ],
      `    DatabaseModule.register(
      (config) => ({
        adapter: 'postgresql',
        postgresql: {
          url: config.get('DATABASE_URL'),
        },
        relationsResolver: databaseRelations,
        schemaResolver: databaseSchema,
      }),
      {
        tables: {
${audited ? '          ...auditTables,\n' : ''}          ...iamTables,
        },
      },
    ),`,
    ),
    renderedPlatformModule(
      'events',
      [
        "import { ConfigService } from '@turystack/nestjs-config'",
        "import { PublisherModule } from '@turystack/nestjs-events/publisher'",
      ],
      `    // Every event a use-case publishes leaves after its transaction commits,
    // always to a bus: on a stage the one the infra's workers() names
    // (\`EVENT_BUS_NAME\`); on a developer machine and the local target
    // docker compose's Floci (\`AWS_ENDPOINT_URL\`), where
    // \`pnpm infra:local\` created the bus and the workers — the local
    // target provisions its own \`e2e\` stage there and passes its bus. There
    // is no in-memory transport: without the bus, or with Floci down, the
    // boot fails saying to run \`pnpm docker:up\` and \`pnpm infra:local\`.
    PublisherModule.registerAsync({
      inject: [
        ConfigService,
      ],
      useFactory: (configService: ConfigService) => {
        const localEndpoint = configService.get('AWS_ENDPOINT_URL')

        return {
          aws: {
            busName: configService.get('EVENT_BUS_NAME'),
            // The local AWS (Floci): the lib signs with the emulator's keys,
            // never the machine's credentials, and refuses a non-local host.
            // The region \`pnpm infra:local\` created the bus in.
            ...(localEndpoint && {
              emulator: localEndpoint,
              region: '${LOCAL_AWS_REGION}',
            }),
          },
          project: '${context.project}',
        }
      },
    }),`,
    ),
    renderedPlatformModule(
      'i18n',
      [
        "import { I18nModule } from '@turystack/nestjs-i18n'",
        "import { baseLocale, locales, messages } from '@/i18n/index.js'",
      ],
      `    I18nModule.forRoot({
      fallback: baseLocale,
      locales,
      messages,
    }),`,
    ),
    renderedPlatformModule(
      'logger',
      [
        "import { LoggerModule } from '@turystack/nestjs-logger'",
      ],
      `    // One JSON line per log on stdout, which Lambda and ECS ship to
    // CloudWatch. Registered, it is also what \`Server.create\` hands Nest:
    // the access line of every request and every error the API answers are
    // logged here, with the defaults masking secrets.
    LoggerModule.register((config) => ({
      adapter: 'cloudwatch',
      cloudwatch: {
        mode: 'stdout',
        service: '${context.name}',
        stage: config.get('STAGE'),
      },
      level: config.get('LOG_LEVEL'),
    })),`,
    ),
    renderedPlatformModule(
      'notifications',
      [
        '// turystack:if notice_preference',
        `import { emailBrand } from '${scope}/brand'`,
        '// turystack:end',
        `import { iamTopics${serves ? ', IamNotificationRecipients' : ''} } from '${scope}/iam'`,
        '// turystack:if notice_preference',
        `import { NotificationsModule${realtime ? ', realtimeOptionsOf' : ''} } from '@turystack/nestjs-notifications'`,
        "import { NotificationsPostgresqlModule } from '@turystack/nestjs-notifications/postgresql'",
        "import { NotificationRoutesModule } from '@turystack/nestjs-notifications/routes'",
        '// turystack:else',
        `import { NotificationsSenderModule${realtime ? ', realtimeOptionsOf' : ''} } from '@turystack/nestjs-notifications'`,
        '// turystack:end',
        '// turystack:if notice_preference',
        "import { notificationAudiences } from '@/notifications/notification.audiences.js'",
        '// turystack:end',
      ],
      `    // What the domains tell people. \`notificationService.send\` checks the
    // topic and publishes the request after the commit; apps/workers finds
    // the people, renders each channel and delivers it. This process only asks.
// turystack:if notice_preference
    // The library serves each audience the person's own notices and switches.
    NotificationsPostgresqlModule.register(),
    NotificationRoutesModule.register(notificationAudiences),
    NotificationsModule.forRoot(${notificationOptions}),
// turystack:else
    NotificationsSenderModule.forRoot(${notificationOptions}),
// turystack:end`,
    ),
    renderedPlatformModule(
      'storage',
      [
        "import { LOCAL_CREDENTIALS } from '@turystack/nestjs-events/local'",
        "import { StorageModule } from '@turystack/nestjs-storage'",
        "import { storageAudiencesOf } from '@turystack/nestjs-storage/contract'",
        "import { storageContexts } from '@/storage/storage.contexts.js'",
      ],
      `    // The files people send go from the browser straight to the bucket; the
    // library serves the route that signs each upload, on every audience a
    // context offers one.
    StorageModule.register(
      (config) => {
        const localEndpoint = config.get('AWS_ENDPOINT_URL')

        return {
          adapter: 'aws-s3',
          aws: {
            region: config.get('AWS_REGION'),
            // The local AWS (Floci): its own keys, never the machine's.
            ...(localEndpoint && {
              credentials: LOCAL_CREDENTIALS,
              endpoint: localEndpoint,
              forcePathStyle: true,
            }),
          },
          bucket: config.get('BUCKET_NAME'),
          publicBaseUrl: config.get('CDN_BASE_URL'),
        }
      },
      {
        contexts: storageContexts,
        routes: {
          audiences: storageAudiencesOf(storageContexts),
        },
      },
    ),`,
    ),
    renderedPlatformModule(
      'testing',
      [
        `import { tables } from '${scope}/database'`,
        "import { TestAudienceModule } from '@turystack/nestjs-testing'",
        "import { IamTestOperatorFactory } from '@/testing/iam-test-operator.factory.js'",
        "import { IamTestTenantFactory } from '@/testing/iam-test-tenant.factory.js'",
      ],
      `// turystack:if company
    // The test audience (\`/api/v1/test\`): the E2E suite's runs, tenants,
// turystack:else
    // The test audience (\`/api/v1/test\`): the E2E suite's runs, people,
// turystack:end
    // operators, seed and cleanup. Registered in every stage, closed — every
    // route 401 — until the stage has a \`TEST_API_KEY\`.
    TestAudienceModule.register((config) => {
      // The mailbox every task of the API reads: the bucket SES receives the
      // stage's test domain into, or Floci's SES on a developer machine and
      // the local target, where the e-mail worker on Floci delivered.
      const testInboxBucket = config.get('TEST_INBOX_BUCKET')
      const localEndpoint = config.get('AWS_ENDPOINT_URL')

      return {
        apiKey: config.get('TEST_API_KEY'),
        emailDomain: config.get('TEST_EMAIL_DOMAIN') ?? 'e2e.invalid',
        inbox: testInboxBucket
          ? {
              bucket: testInboxBucket,
            }
          : localEndpoint
            ? {
                emulator: localEndpoint,
              }
            : undefined,
        // The audience's defaults name the IAM tables without their domain prefix.
        model: {
// turystack:if company
          kindTables: [
            'iam_organization',
            'iam_role',
          ],
          memberTable: 'iam_membership',
          tenantTable: 'iam_organization',
// turystack:else
          // The library asks for a table that says who is of the platform: with no company, the role is.
          kindColumn: 'audience',
          kindTables: [
            'iam_role',
          ],
          memberTable: 'iam_user_role',
          tenantTable: 'iam_role',
// turystack:end
          userTable: 'iam_user',
        },
        operatorFactory: IamTestOperatorFactory,
        stage: config.get('STAGE'),
        tables,
        tenantFactory: IamTestTenantFactory,
      }
    }),`,
    ),
    [
      apiModuleOf('platform', 'idempotency').file,
      `${context.features.has('redis') ? '' : "import { DynamoDBClient } from '@aws-sdk/client-dynamodb'\n"}import { Module } from '@nestjs/common'
import { APP_INTERCEPTOR } from '@nestjs/core'
${context.features.has('redis') ? '' : "import { LOCAL_CREDENTIALS } from '@turystack/nestjs-events/local'\n"}import { IdempotencyModule } from '@turystack/nestjs-idempotency'

import { IdempotentCreationInterceptor } from '@/idempotency/idempotent-creation.interceptor.js'

@Module({
  imports: [
${renderIdempotencyModule(context.features, context.project)}
  ],
  providers: [
    {
      provide: APP_INTERCEPTOR,
      useClass: IdempotentCreationInterceptor,
    },
  ],
})
export class IdempotencyPlatformModule {}
`,
    ],
    [
      apiModuleOf('platform', 'oauth').file,
      `import { Global, Module } from '@nestjs/common'
import { oauthClients } from '${scope}/oauth-clients'
import { OAuthModule } from '@turystack/nestjs-oauth'
import { PostgresqlOAuthCodeStore } from '@turystack/nestjs-oauth/postgresql'
// turystack:if sign_in_social
import { SocialAuthModule } from '@turystack/nestjs-social-auth'
// turystack:end

import { SessionLedger } from '@/oauth/session-ledger.js'
import { SessionSignOut } from '@/oauth/session-sign-out.js'

// A sign-in left open in a tab still completes hours later.
const SIGN_IN_TIME_TO_LIVE_SECONDS = 12 * 60 * 60

@Global()
@Module({
  exports: [
    SessionSignOut,
  ],
  imports: [
    OAuthModule.register((config) => ({
      clients: oauthClients({
${origins ? `${origins}\n` : ''}        // turystack:audience-origins
      }),
      // One cookie pair per app: they share the API's host.
      cookie: {
        perClient: true,
        secure: config.get('NODE_ENV') === 'production',
      },
${
  context.features.has('native_app')
    ? `      // An app that repeats a refresh whose answer was lost gets the same token back.
      refreshTokenSecret: config.get('ACCESS_SECRET'),
`
    : ''
}      // The session table is the ledger of sign-ins.
      sessions: SessionLedger,
      signInUrl: config.get('AUTH_APP_URL'),
      // The sign-ins in progress are rows of \`oauth_store_record\`:
      // \`/authorize\` on one API task and \`/token\` on another read the
      // same transaction and code.
      store: PostgresqlOAuthCodeStore,
      transactionTimeToLiveSeconds: SIGN_IN_TIME_TO_LIVE_SECONDS,
    })),
// turystack:if sign_in_social
    // One whose id is unset refuses each credential with
    // \`social_auth.unauthorized\`, and the sign-in app shows its button only
    // where the stage holds that id.
    SocialAuthModule.register((config) => ({
${socialProvidersOf(context.features)
  .map((provider) => provider.module)
  .join('')}    })),
// turystack:end
  ],
  providers: [
    SessionSignOut,
  ],
})
export class OAuthPlatformModule {}
`,
    ],
  ])
}

/** The libraries `AppModule` imports, in the order their routes and hooks enter. */
const PLATFORM_MODULES = [
  'config',
  'logger',
  'i18n',
  'events',
  'notifications',
  'database',
  'idempotency',
  'access',
  'oauth',
  'storage',
  'testing',
] as const

/** A module's import line, as a root module writes it. */
function moduleImport(module: ApiModule): string {
  return `import { ${module.className} } from '${module.specifier}'`
}

/** The audiences of a root module: what a person calls, `auth` first. */
function audienceModulesOf(context: ApiTemplateContext): ApiModule[] {
  return [
    'auth',
    ...context.audiences,
  ].map((audience) => apiModuleOf('audiences', audience))
}

function renderAppModule(context: ApiTemplateContext): string {
  const scope = context.scope
  const serverless = context.features.has('serverless')
  const audited = context.features.has('audit')
  const audiences = serverless ? [] : audienceModulesOf(context)
  const modules = [
    apiModuleOf('domains', 'iam'),
    ...PLATFORM_MODULES.map((name) => apiModuleOf('platform', name)),
  ]
  const [iam, ...platform] = modules.map(({ className }) => `    ${className},`)

  return `import { Module } from '@nestjs/common'
${audited ? `import { AuditModule } from '${scope}/audit'\n` : ''}import { ContextModule } from '@turystack/nestjs-context'

${[
  ...audiences,
  ...modules,
]
  .map(moduleImport)
  .join('\n')}

@Module({
  imports: [
${
  serverless
    ? ''
    : `    // The audiences come before the routes the libraries serve: Nest matches
    // the paths in the order the modules enter.
${audiences.map(({ className }) => `    ${className},`).join('\n')}
    ${AUDIENCE_MODULES_MARKER}
`
}    ContextModule.register(),
${iam}
${audited ? '    AuditModule,\n' : ''}${platform.join('\n')}
    ${MODULES_MARKER}
  ],
})
export class AppModule {}
`
}

/** Each audience of the API and its controllers, one module each. */
function renderAudienceModules(context: ApiTemplateContext): GeneratedFiles {
  return Object.fromEntries(
    [
      'auth',
      ...context.audiences,
    ].map((audience) => [
      apiModuleOf('audiences', audience).file,
      renderAudienceModule(audience, controllersOf(audience, context.features)),
    ]),
  )
}

function controller(name: string, path: string): ControllerImport {
  return [
    name,
    path,
  ]
}

/**
 * The controllers of one audience, by class and path under `controllers/`: the
 * auth steps every repository has, or an audience's profile and sign-out and
 * then what `create` writes of the IAM model for it.
 */
function controllersOf(
  audience: string,
  features: Features,
): ControllerImport[] {
  const password = features.has('sign_in_password')
  const social = features.has('sign_in_social')
  const byAudience: Record<string, ControllerImport[]> = {
    backoffice: [
      [
        'AccountBackofficeController',
        'backoffice/iam/account/account.controller',
      ],
      [
        'InvitationBackofficeController',
        'backoffice/iam/invitation/invitation.controller',
      ],
      [
        'MemberBackofficeController',
        'backoffice/iam/member/member.controller',
      ],
      ...(features.has('company')
        ? [
            controller(
              'OrganizationBackofficeController',
              'backoffice/iam/organization/organization.controller',
            ),
          ]
        : []),
      ...(password
        ? [
            controller(
              'PasswordBackofficeController',
              'backoffice/iam/password/password.controller',
            ),
          ]
        : []),
      [
        'PermissionBackofficeController',
        'backoffice/iam/permission/permission.controller',
      ],
      [
        'RoleBackofficeController',
        'backoffice/iam/role/role.controller',
      ],
      [
        'UserBackofficeController',
        'backoffice/iam/user/user.controller',
      ],
      ...(social
        ? [
            controller(
              'UserSocialIdentityBackofficeController',
              'backoffice/iam/user-social-identity/user-social-identity.controller',
            ),
          ]
        : []),
      [
        'VerificationBackofficeController',
        'backoffice/iam/verification/verification.controller',
      ],
      ...(features.has('audit')
        ? [
            controller(
              'AuditEventBackofficeController',
              'backoffice/audit/audit-event/audit-event.controller',
            ),
          ]
        : []),
    ],
    console: [
      [
        'AccountConsoleController',
        'console/iam/account/account.controller',
      ],
      [
        'InvitationConsoleController',
        'console/iam/invitation/invitation.controller',
      ],
      [
        'MemberConsoleController',
        'console/iam/member/member.controller',
      ],
      [
        'OrganizationConsoleController',
        'console/iam/organization/organization.controller',
      ],
      ...(password
        ? [
            controller(
              'PasswordConsoleController',
              'console/iam/password/password.controller',
            ),
          ]
        : []),
      [
        'PermissionConsoleController',
        'console/iam/permission/permission.controller',
      ],
      [
        'RoleConsoleController',
        'console/iam/role/role.controller',
      ],
      ...(social
        ? [
            controller(
              'UserSocialIdentityConsoleController',
              'console/iam/user-social-identity/user-social-identity.controller',
            ),
          ]
        : []),
      [
        'VerificationConsoleController',
        'console/iam/verification/verification.controller',
      ],
      ...(features.has('workspaces')
        ? [
            controller(
              'WorkspaceConsoleController',
              'console/iam/workspace/workspace.controller',
            ),
          ]
        : []),
      ...(features.has('audit')
        ? [
            controller(
              'AuditEventConsoleController',
              'console/audit/audit-event/audit-event.controller',
            ),
          ]
        : []),
    ],
    // A product people sign up to on their own: the account is all it manages.
    ...(features.has('company')
      ? {}
      : {
          customer: [
            controller(
              'AccountCustomerController',
              'customer/iam/account/account.controller',
            ),
            ...(password
              ? [
                  controller(
                    'PasswordCustomerController',
                    'customer/iam/password/password.controller',
                  ),
                ]
              : []),
            ...(social
              ? [
                  controller(
                    'UserSocialIdentityCustomerController',
                    'customer/iam/user-social-identity/user-social-identity.controller',
                  ),
                ]
              : []),
            controller(
              'VerificationCustomerController',
              'customer/iam/verification/verification.controller',
            ),
          ],
        }),
  }

  if (audience !== 'auth') {
    return [
      ...baseControllersOf(audience),
      ...(byAudience[audience] ?? []),
    ]
  }

  return [
    ...(features.has('sign_up_form')
      ? [
          controller(
            'AccountController',
            'auth/iam/account/account.controller',
          ),
        ]
      : []),
    [
      'SessionController',
      'auth/iam/session/session.controller',
    ],
    [
      'InvitationController',
      'auth/iam/invitation/invitation.controller',
    ],
    ...(features.has('company')
      ? [
          controller(
            'OrganizationController',
            'auth/iam/organization/organization.controller',
          ),
        ]
      : []),
    ...(password
      ? [
          controller(
            'PasswordController',
            'auth/iam/password/password.controller',
          ),
        ]
      : []),
  ]
}

/** What every audience starts with: the person's profile, and signing out. */
function baseControllersOf(audience: string): ControllerImport[] {
  return [
    [
      profileControllerName(audience),
      `${audience}/iam/profile/profile.controller`,
    ],
    [
      sessionControllerName(audience),
      `${audience}/iam/session/session.controller`,
    ],
  ]
}

/**
 * The class an audience's profile controller is born as: the resource, then
 * the audience — `ProfileConsoleController` — so two audiences' controllers of
 * the same resource never share a name (CTL-2).
 */
function profileControllerName(audience: string): string {
  return `Profile${pascalCase(audience)}Controller`
}

/**
 * The tag of one scenario of the contract: `@<audience>.<operationId>:<scenario>`,
 * the operationId the route declares. `gate:scenario-coverage` asks for the
 * `default` of every operation in the title of an E2E test.
 */
export function scenarioTag(
  method: string,
  audience: string,
  path: string,
  scenario: string,
): string {
  return `@${audience}.${operationIdOf(method, audience, path)}:${scenario}`
}

/** Who the E2E files of an audience call as, in the words of the suite's harness. */
export type AudienceCallers = {
  /** A person signed in to the audience, who holds its keys. */
  holder: string
  /** The import lines of what the expressions name, by the line of each file that needs them. */
  imports: {
    access: string
    profile: string
  }
  /** A person signed in to another app alone. */
  other_app: string
  /** A person signed in to the audience whose role grants nothing. */
  without_keys: string
}

function callersOf(audience: string, company: boolean): AudienceCallers {
  if (audience === 'backoffice') {
    return {
      holder: 'operator()',
      imports: {
        access:
          "import { operatorWithoutKeys, signUp } from '../support/harness.js'",
        profile:
          "import { operator, requestAs } from '../../support/harness.js'",
      },
      other_app: 'signUp()',
      without_keys: 'operatorWithoutKeys()',
    }
  }

  const owner = company ? 'ownerOf' : 'customerOf'
  const names = isMainAudience(audience, company)
    ? [
        owner,
        'requestAs',
        'signUp',
      ]
    : [
        'requestAs',
        'signUp',
      ]

  return {
    holder: 'signUp()',
    imports: {
      access: "import { operator, withoutKeys } from '../support/harness.js'",
      profile: `import { ${names.join(', ')} } from '../../support/harness.js'`,
    },
    other_app: 'operator()',
    without_keys: 'withoutKeys()',
  }
}

/** The application a person signs up to: where the critical flow runs. */
function isMainAudience(audience: string, company: boolean): boolean {
  return audience === (company ? 'console' : 'customer')
}

/**
 * One audience's profile, end to end: a read, a change and what reads back.
 * Who may not reach it is the sweep of the audience's access, and every rule
 * of the profile is asserted in the domain. The main application's is IAM's
 * critical flow — a tenant's owner signs in the way a person does and reads
 * who they are, the smoke that runs after every deploy, `prd` included.
 */
function renderAudienceControllerE2eTest(
  audience: string,
  company: boolean,
  namespace: string,
  callers: AudienceCallers,
): string {
  const read = scenarioTag('GET', audience, 'profile', 'default')
  const update = scenarioTag('PATCH', audience, 'profile', 'default')
  const signUpload = scenarioTag(
    'POST',
    audience,
    'storage:sign-upload',
    'default',
  )
  const isMain = isMainAudience(audience, company)
  const testing = isMain
    ? "import { smoke, testRun, useTenant } from '@turystack/nestjs-testing/e2e'\n\n"
    : ''
  const smokeCase = isMain
    ? `  describe('the critical flow (smoke)', () => {
    const tenant = useTenant(() => testRun())

// turystack:if company
    smoke('signs the owner of a tenant in, and reads who they are in their organization', async () => {
      const owner = await ownerOf(tenant)
      const read = await requestAs(
        owner,
        '${audience}',
        'GET',
        'profile',
      ).expect(200)

      expect(read.body).toMatchObject({
        organization: {
          organization_id: tenant.organization_id,
        },
        user: {
          user_id: tenant.user_id,
        },
      })
    })
// turystack:else
    smoke('signs a customer in, and reads who they are', async () => {
      const customer = await customerOf(tenant)
      const read = await requestAs(
        customer,
        '${audience}',
        'GET',
        'profile',
      ).expect(200)

      expect(read.body.user.user_id).toBe(tenant.user_id)
    })
// turystack:end
  })

`
    : ''

  return `import { describe, expect, it } from 'vitest'

${testing}${callers.imports.profile}
import { PHOTO, uploadPhotoAs } from '../../support/storage.js'

describe('${audience} profile (e2e)', () => {
${smokeCase}  it('reads the person signed in, and what they change of themselves ${read} ${update}', async () => {
    const holder = await ${callers.holder}
    const read = await requestAs(
      holder,
      '${audience}',
      'GET',
      'profile',
    ).expect(200)

    expect(read.body.user).toMatchObject({
// turystack:if email_required
      email: holder.email,
// turystack:end
// turystack:if sign_in_password
      has_password: true,
// turystack:end
      user_id: holder.user_id,
    })
// turystack:if sign_in_password
    expect(read.body.user).not.toHaveProperty('password_hash')
// turystack:end
    expect(read.body.permissions).toContain('${namespace}:profile.read')

    const changed = await requestAs(
      holder,
      '${audience}',
      'PATCH',
      'profile',
    )
      .send({
        name: 'Ana Souza',
        time_zone: 'america/sao_paulo',
      })
      .expect(200)
    const again = await requestAs(
      holder,
      '${audience}',
      'GET',
      'profile',
    ).expect(200)

    expect(changed.body.user).toMatchObject({
      name: 'Ana Souza',
      time_zone: 'America/Sao_Paulo',
    })
    expect(again.body).toEqual(changed.body)
  })

  it('keeps the photo the person sends, serves it by its address, and takes it away ${signUpload}', async () => {
    const holder = await ${callers.holder}
    const change = (avatarUrl: string | null) =>
      requestAs(holder, '${audience}', 'PATCH', 'profile')
        .send({
          avatar_url: avatarUrl,
        })
        .expect(200)

    const saved = await change(await uploadPhotoAs(holder, '${audience}'))
    const read = await requestAs(
      holder,
      '${audience}',
      'GET',
      'profile',
    ).expect(200)
    const served = await fetch(read.body.user.avatar_url)

    expect(read.body.user.avatar_url).toBe(saved.body.user.avatar_url)
    expect(served.status).toBe(200)
    expect(Buffer.from(await served.arrayBuffer())).toEqual(PHOTO)

    const removed = await change(null)

    expect(removed.body.user.avatar_url).toBeNull()
  })
})
`
}

/**
 * The sweep of one audience's access: every operation its OpenAPI document
 * publishes, asked by who may not reach it. A controller added later enters
 * it by itself, so no other E2E file asserts a 401 or a 403 of access.
 */
function renderAudienceAccessE2eTest(
  audience: string,
  callers: AudienceCallers,
): string {
  return `import { describe, expect, it } from 'vitest'

import { wrongAccess } from '../support/access.js'
${callers.imports.access}

describe('who reaches the ${audience} operations (e2e)', () => {
  it('refuses in every operation who did not sign in, who signed in to another app and who holds no key', async () => {
    const callers = {
      other_app: await ${callers.other_app},
      without_keys: await ${callers.without_keys},
    }

    await expect(wrongAccess('${audience}', callers)).resolves.toEqual([])
  })
})
`
}

/** `add audience` offers the photo to its audience above this line. */
export const STORAGE_AVATAR_MARKER = '      // turystack:audience-avatar'

/** The audience's line in the photo's context: who may send one, by the keys the audience checks. */
export function storageAvatarEntry(
  audience: string,
  namespace = audience,
): string {
  const isIdentifier = (name: string) => /^[a-z_$][\w$]*$/iu.test(name)
  const key = isIdentifier(audience) ? audience : `'${audience}'`
  const permissions = isIdentifier(namespace)
    ? `PERMISSION.${namespace}`
    : `PERMISSION['${namespace}']`

  return `      ${key}: ${permissions}.profile.update,`
}

function renderStorageContexts(
  scope: string,
  audiences: readonly string[],
): string {
  return `import type {} from '@turystack/nestjs-storage'
import {
  defineStorageContexts,
  type InferStorageContexts,
} from '@turystack/nestjs-storage/contract'

import { PERMISSION } from '${scope}/iam'

export const storageContexts = defineStorageContexts({
  user_avatar: {
    accept: 'image',
    maxSizeBytes: 5 * 1024 * 1024,
    owner: 'user',
    upload: {
${audiences.map((audience) => storageAvatarEntry(audience)).join('\n')}
${STORAGE_AVATAR_MARKER}
    },
    // Read by its address, without a session: the bucket serves this folder alone.
    visibility: 'public',
  },
})

declare module '@turystack/nestjs-storage' {
  interface StorageContextMap
    extends InferStorageContexts<typeof storageContexts> {}
}
`
}

function renderAudienceController(
  audience: string,
  scope: string,
  namespace = audience,
): string {
  const isIdentifier = /^[a-z_$][\w$]*$/iu.test(namespace)
  const permissions = isIdentifier
    ? `PERMISSION.${namespace}`
    : `PERMISSION['${namespace}']`
  return `import { Body, Inject } from '@nestjs/common'
import {
  GetUserProfileUseCase,
  PERMISSION,
  type RequestProfile,
  UpdateUserProfileOrchestrator,
} from '${scope}/iam'
import {
  ACL,
  AuthenticatedProfile,
} from '@turystack/nestjs-access'
import { Controller, Route } from '@turystack/nestjs-server'
import { ContextService, readerFromContext } from '@turystack/nestjs-context'

import {
  type ProfileResponse,
  profileResponse,
  type UpdateProfileBody,
  updateProfileBody,
} from './profile.controller.contract.js'

@Controller({
  prefix: '${audience}',
  tag: 'Profile',
})
export class ${profileControllerName(audience)} {
  constructor(
    @Inject(ContextService)
    private readonly contextService: ContextService,
    @Inject(GetUserProfileUseCase)
    private readonly getUserProfileUseCase: GetUserProfileUseCase,
    @Inject(UpdateUserProfileOrchestrator)
    private readonly updateUserProfileOrchestrator: UpdateUserProfileOrchestrator,
  ) {}

  @ACL(${permissions}.profile.read)
  @Route({
// turystack:if company
    description:
      'The signed-in person, the organization they are acting for, and the permissions they hold there.',
// turystack:else
    description: 'The signed-in person, their role and the permissions it grants.',
// turystack:end
    method: 'GET',
    path: 'profile',
    responses: {
      200: profileResponse,
    },
    summary: 'Get Profile',
  })
  async profile(
    @AuthenticatedProfile() profile: RequestProfile,
  ): Promise<ProfileResponse> {
    return this.getUserProfileUseCase.execute({
// turystack:if company
      organization_id: profile.organization_id,
// turystack:else
      audience: '${namespace === 'backoffice' ? 'platform' : 'customer'}',
// turystack:end
// turystack:if workspaces
      session_id: profile.session_id,
// turystack:end
      user_id: profile.user_id,
    }, {
      reader: readerFromContext(this.contextService.get(), 'person'),
    })
  }

  @ACL(${permissions}.profile.update)
  @Route({
    description: 'Changes the parts of the profile a person owns.',
    method: 'PATCH',
    parameters: {
      body: updateProfileBody,
    },
    path: 'profile',
    responses: {
      200: profileResponse,
    },
    summary: 'Update Profile',
  })
  async update(
    @AuthenticatedProfile() profile: RequestProfile,
    @Body() body: UpdateProfileBody,
  ): Promise<ProfileResponse> {
    await this.updateUserProfileOrchestrator.execute({
      avatar_upload_key: body.avatar_url,
// turystack:if email && !email_proof
      email: body.email,
// turystack:end
      locale: body.locale,
      name: body.name,
// turystack:if phone && !phone_proof
      phone: body.phone,
// turystack:end
      time_zone: body.time_zone,
      user_id: profile.user_id,
    }, {
      reader: readerFromContext(this.contextService.get(), 'person'),
    })

    return this.getUserProfileUseCase.execute({
// turystack:if company
      organization_id: profile.organization_id,
// turystack:else
      audience: '${namespace === 'backoffice' ? 'platform' : 'customer'}',
// turystack:end
// turystack:if workspaces
      session_id: profile.session_id,
// turystack:end
      user_id: profile.user_id,
    }, {
      reader: readerFromContext(this.contextService.get(), 'person'),
    })
  }
}
`
}

/**
 * The class an audience's session controller is born as — the resource, then
 * the audience, like the profile's (CTL-2).
 */
function sessionControllerName(audience: string): string {
  return `Session${pascalCase(audience)}Controller`
}

/**
 * Signing out of one audience. The auth audience only signs people in; a
 * session ends where it is used, so every signed-in audience serves its own
 * `POST session:sign-out` (CTL-7: an action on the session, a custom method).
 *
 * The controller declares no `path`: Nest joins a controller path and a route
 * path with a slash, so `path: 'session'` with `'::sign-out'` would serve
 * `session/:sign-out`. The whole `session::sign-out` sits on the route.
 *
 * It is `@Public()`: the refresh cookie is the credential being revoked, and
 * an expired access token must not keep a person from signing out — under
 * `@Auth()` the route would answer 401 and the refresh token would live on.
 */
function renderAudienceSessionController(
  audience: string,
  scope: string,
): string {
  const isIdentifier = /^[a-z_$][\w$]*$/iu.test(audience)
  const access = isIdentifier
    ? `AUDIENCE_ACCESS.${audience}`
    : `AUDIENCE_ACCESS['${audience}']`

  return `import { Body, Inject, Req, Res } from '@nestjs/common'
import { Public } from '@turystack/nestjs-access'
import type {
  CookieReadable,
  CookieWritable,
} from '@turystack/nestjs-oauth'
import { Controller, Route } from '@turystack/nestjs-server'

import { AUDIENCE_ACCESS } from '${scope}/iam'

import { SessionSignOut } from '@/oauth/session-sign-out.js'
import { type EmptyBody, emptyBody } from './session.controller.contract.js'

@Controller({
  prefix: '${audience}',
  tag: 'Session',
})
export class ${sessionControllerName(audience)} {
  constructor(
    @Inject(SessionSignOut)
    private readonly sessionSignOut: SessionSignOut,
  ) {}

  @Public()
  @Route({
    description: 'Revokes the refresh token and expires the session cookies.',
    method: 'POST',
    parameters: {
      body: emptyBody,
    },
    path: 'session::sign-out',
    responses: {
      204: {
        description: 'Signed out.',
      },
    },
    summary: 'Sign Out',
  })
  async signOut(
    @Body() _body: EmptyBody,
    @Req() request: CookieReadable,
    @Res({
      passthrough: true,
    })
    response: CookieWritable,
  ): Promise<void> {
    await this.sessionSignOut.execute(request, response, ${access}.clients)
  }
}
`
}

/** The browser origins the API answers with credentials, one line each. */
function renderCorsOrigins(context: ApiTemplateContext): string {
  return [
    "    config.get('AUTH_APP_URL'),",
    ...sitesOf(context.audiences).map(
      (audience) => `    config.get('${originEnvName(audience)}'),`,
    ),
    '    // turystack:audience-cors',
  ].join('\n')
}

/**
 * An API on Lambda is the same application, cut: the server runs every
 * controller, a function only its own, and both start from \`AppModule\`.
 */
function renderServerlessFiles(context: ApiTemplateContext): GeneratedFiles {
  const audiences = audienceModulesOf(context)

  return {
    'src/config/cors-origins.ts': `import type { ConfigService } from '@turystack/nestjs-config'

/** Read by the server and by the functions: one list for both. */
export function corsOrigins(config: ConfigService): string[] {
  return [
${renderCorsOrigins(context)}
  ]
}
`,
    [SERVER_MODULE]: `import { Module } from '@nestjs/common'

import { AppModule } from '@/app.module.js'
${audiences.map(moduleImport).join('\n')}

/** The API in one process: \`pnpm dev\`, the E2E suite and the image that migrates a stage. */
@Module({
  imports: [
${audiences.map(({ className }) => `    ${className},`).join('\n')}
    ${AUDIENCE_MODULES_MARKER}
    AppModule,
  ],
})
export class ServerModule {}
`,
    'src/serverless.ts': `import { defineServerless } from '@turystack/nestjs-serverless'

import { AppModule } from '@/app.module.js'
import { corsOrigins } from '@/config/cors-origins.js'
${contentLocalesImport(context)}
/**
 * How \`nestjs-serverless build\` cuts the API: one function per
 * \`controllers/<audience>/<domain>\`, and \`shared\` for the routes the
 * libraries bring.
 */
export default defineServerless({
  module: AppModule,
  server: (config) => ({
    cors: {
      origins: corsOrigins(config),
    },
${contentLocalesOption(context, '    ')}  }),
})
`,
  }
}

// The languages a text is kept in: the API answers each request in one of them.
function contentLocalesImport(context: ApiTemplateContext): string {
  return context.features.has('localized_content')
    ? `import { CONTENT_LOCALES } from '${context.scope}/database'\n`
    : ''
}

function contentLocalesOption(
  context: ApiTemplateContext,
  indent: string,
): string {
  return context.features.has('localized_content')
    ? `${indent}locales: CONTENT_LOCALES,\n`
    : ''
}

function renderMain(context: ApiTemplateContext): string {
  const serverless = context.features.has('serverless')
  const rootModule = serverless ? 'ServerModule' : 'AppModule'
  const origins = renderCorsOrigins(context)
  const projects = [
    'auth',
    ...context.audiences,
  ]
    .map(
      (audience) => `    {
      name: '${audience}',
      prefix: '${audience}',
      title: '${titleCase(audience)} API',
    },`,
    )
    .join('\n')

  return `import 'reflect-metadata'

import { brand } from '${context.scope}/brand'
import { Server } from '@turystack/nestjs-server'

${serverless ? "import { corsOrigins } from './config/cors-origins.js'\n" : ''}${contentLocalesImport(context)}import { ${rootModule} } from './${serverless ? 'modules/platform/server' : 'app'}.module.js'

await Server.create(${rootModule}, (config) => ({
  cors: {
    origins: ${
      serverless
        ? 'corsOrigins(config)'
        : `[
${origins}
    ]`
    },
  },
  description: brand.name,
  docs: {
    provider: 'scalar',
    theme: 'default',
  },
  globalPrefix: 'api',
  healthMessage: \`\${brand.name} is healthy\`,
${contentLocalesOption(context, '  ')}  port: config.get('PORT'),
  projects: [
${projects}
    // turystack:audience-projects
  ],
  // SIGTERM drains: /health answers 503, the requests in flight finish, then
  // the database pool closes — below ECS's 30 s before SIGKILL.
  shutdownTimeoutMilliseconds: config.get('SHUTDOWN_TIMEOUT_MILLISECONDS'),
  title: brand.name,
}))
`
}

/** Where `add audience` registers its client's origin in the e2e harness. */
export const E2E_ORIGINS_MARKER = '  // turystack:audience-e2e-origins'

/**
 * What the sign-up e2e test sends as `Accept-Language`, and the locale it
 * expects stored. A product with a second locale is asked for it, so the test
 * proves the header won over the base. A product with one locale is asked
 * first for a language no project ships (`nl`), then for its base: the
 * account is stored in the base, the one the product can answer in.
 */
export function signUpLocale(context: {
  baseLocale: SupportedLocale
  locales: readonly SupportedLocale[]
}): {
  acceptLanguage: string
  expected: SupportedLocale
} {
  const primary = (tag: string) => tag.split('-')[0] ?? tag
  const baseTag = LOCALE_TAGS[context.baseLocale]
  const second = context.locales.find((locale) => locale !== context.baseLocale)

  if (second === undefined) {
    return {
      acceptLanguage: `nl-NL,nl;q=0.9,${primary(baseTag)};q=0.8`,
      expected: context.baseLocale,
    }
  }

  const tag = LOCALE_TAGS[second]

  return {
    acceptLanguage: `${tag},${primary(tag)};q=0.9,${primary(baseTag)};q=0.8`,
    expected: second,
  }
}

export function generateApiFiles(context: ApiTemplateContext): GeneratedFiles {
  const scope = context.scope
  const signUpAsked = signUpLocale(context)
  const serverless = context.features.has('serverless')
  const company = context.features.has('company')
  const password = context.features.has('sign_in_password')
  const signUpForm = context.features.has('sign_up_form')
  const notices = context.features.has('notice_preference')
  const sessionRoutes = [
    ...(password
      ? [
          '`sign-in`',
        ]
      : []),
    ...(context.features.has('code_request')
      ? [
          '`code`',
        ]
      : []),
    ...(context.features.has('sign_in_code')
      ? [
          '`sign-in-with-code`',
        ]
      : []),
    ...(context.features.has('sign_in_social')
      ? [
          '`social`',
        ]
      : []),
  ].join(' · ')
  const contactRoutes = [
    ...(context.features.has('email_verification')
      ? [
          '`profile:send-verification-code` then `profile:verify-contact`',
        ]
      : []),
    ...(context.features.has('email_proof')
      ? [
          'the e-mail change, `profile:request-email-change` (a code to the new\naddress) then `profile:confirm-email-change`',
        ]
      : []),
    ...(context.features.has('phone_proof')
      ? [
          'the phone change, `profile:request-phone-change` (a code to the new\nnumber) then `profile:confirm-phone-change`',
        ]
      : []),
  ].join(',\n')
  const audienceRows = context.audiences
    .map((audience) => {
      const consumer =
        audience === CUSTOMER_AUDIENCE
          ? "the end user's app, whose screens are not in this repository yet"
          : `\`apps/${audience}\``

      return `| \`${audience}\` | \`/api/v1/${audience}/openapi\` | ${consumer} |`
    })
    .join('\n')
  const audienceTable =
    audienceRows === ''
      ? '| — | — | `turystack add audience <name>` |'
      : audienceRows

  const files: GeneratedFiles = {
    '.gitignore': `coverage\ndist\n${serverless ? 'dist-functions\n' : ''}e2e-results\nnode_modules\n*.tsbuildinfo\n`,
    'biome.jsonc': renderBiomeConfig({
      kind: 'backend',
      nested: true,
      scope,
    }),
    'package.json': renderManifest({
      dependencies: sortedRecord(context.dependencies),
      devDependencies: sortedRecord(context.devDependencies),
      engines: {
        node: '>=24',
      },
      name: `${scope}/${context.name}`,
      portless: portlessScripts(context.name, context.project, DEV_COMMAND)
        .portless,
      private: true,
      scripts: {
        ...portlessScripts(context.name, context.project, DEV_COMMAND).scripts,
        alias: 'tsc-alias -p tsconfig.build.json',
        build: 'tsc -b tsconfig.build.json && tsc-alias -p tsconfig.build.json',
        check: 'biome check .',
        'check:fix': 'biome check --write .',
        // The build's: the image a release runs it from holds no `src`.
        'database:seed': 'node dist/database/seed.js',
        // The mock, under this app's portless name: \`pnpm design\` runs it in
        // place of \`dev\`, so a frontend changes no variable between the two.
        design: `${dependenciesBuild(scope, context.name)} && ${PORTLESS_DEV} --script design:app`,
        'design:app': DESIGN_COMMAND,
        format: 'biome format --write .',
        lint: 'biome lint .',
        // Each audience's document, from the contract, with no server.
        openapi: `${dependenciesBuild(scope, context.name)} && tsx src/contract/openapi.ts`,
        start: 'node dist/main.js',
        test: 'vitest run',
        'test:coverage': 'vitest run --coverage',
        // One E2E suite, two targets: `test:e2e` against this app started
        // locally on a disposable database (every case, what a pull request
        // runs); `test:smoke` and `test:e2e:full` against a stage (the smoke
        // cases after every deploy, every case once a night).
        ...E2E_SCRIPTS,
        typecheck: 'tsc --noEmit',
      },
      type: 'module',
      version: '0.0.0',
    }),
    'README.md': `# ${scope}/${context.name}

The API, and the authorization server behind every sign-in.

## Audiences

Each audience is one surface, one OpenAPI document, and one frontend
application that consumes it.

| Audience | Document | Consumed by |
|---|---|---|
| \`auth\` | \`/api/v1/auth/openapi\` | \`apps/auth\` |
${audienceTable}

## What lives here, and what does not

This app holds delivery, composition and the contract. Every request and
response a route validates or answers with is in the route contract beside
its controller, picked from the entity schemas of \`domains/\`; entity, table
registration, use case and error catalogue live in \`domains/\`, one package
each; the tables are \`${scope}/database\`; who may sign in is
\`${scope}/oauth-clients\`, the same module the browser reads.

\`\`\`text
src/
├── main.ts                     the server: audiences, CORS, docs, graceful shutdown
├── app.module.ts               imports the modules, and configures nothing
${serverless ? '├── serverless.ts               the same app cut into Lambda functions\n' : ''}├── modules/
│   ├── audiences/              the controllers of each audience
│   ├── domains/                the providers of each domain
│   └── platform/               each library the API configures, one module each
├── config/config.schema.ts     every variable the API reads, validated at boot
├── contract/
│   ├── contract.ts             every route of every route contract, and the rows a Design starts with
│   ├── routes/                 the routes the libraries serve, declared for the contract
│   ├── openapi.ts              writes openapi/<audience>.json, what each frontend's SDK is generated from
│   └── design.ts               the mock \`pnpm design\` runs, under this app's portless name
├── database/seed.ts            brings the database in line with the catalogue
├── controllers/<audience>/<domain>/<resource>/
│   ├── <resource>.controller.ts            the routes, importing their schemas from beside
│   └── <resource>.controller.contract.ts   defineRoute of each route, its request and response
│                                           (.pick() of the entities), its mocks, and the
│                                           codes it answers from the domain's catalogue
├── i18n/                       the locales a person can have; no text lives here
${notices ? '├── notifications/              which notice routes each audience serves, and where they are kept\n' : ''}├── idempotency/                a creation repeated with its Idempotency-Key answers the first result
├── storage/storage.contexts.ts each kind of file a person sends: its types, its size, who may send it
└── testing/                    the test audience's factories: a run's ${company ? 'tenant' : 'customer'} and operator
e2e/
├── <audience>/<domain>/<resource>.e2e.test.ts   one per controller: its resource's life
├── <audience>/access.e2e.test.ts                one per audience: who reaches its operations
├── test/test-audience.e2e.test.ts
├── scenarios.exempt.ts         the operations no E2E can call, and why
└── support/                    database, harness, access sweep, local target, targets
\`\`\`

Each audience declares its own schemas: the profile, a session's
list${company ? ', an organization' : ''} — the backoffice's route contracts write theirs, picked
from the entities, even where they repeat the ${company ? 'console' : 'customer'}'s word for word. A file
under \`controllers/<audience>/\` never imports another audience's folder
(\`gate:audience-imports\`). A route whose mocks
answer a \`failure(...)\` declares the codes it answers (\`exceptions:
[iamExceptions.roleInUse]\`): the document publishes each one, and
\`defineRoute\` refuses a mock that answers a business code the route does not
declare. The mocks are read only by \`design.ts\` and the contract's proof,
never by a module the API boots. \`pnpm --filter ./apps/${context.name} openapi\`
writes the documents, and \`pnpm --filter ./apps/${context.name} design\` serves
the mock; both build the domains first, which the schemas resolve to.

Nothing here tests the contract itself: \`turystack-proof structure\` runs it —
every mock against its schema, the \`@<operationId>:default\` of every operation in
the title of an E2E test that runs, or in \`unreproducibleScenarios\` of
\`e2e/scenarios.exempt.ts\` with the reason, and every business code a route
answers asserted by some test, the domain's — and the E2E suite refuses to start against an API whose published OpenAPI is not the
contract, audience by audience.

## E2E: one suite, two targets

One file per controller per audience, outside \`src\`
(\`e2e/<audience>/<domain>/<resource>.e2e.test.ts\`), written against HTTP,
people made the way the product makes them at addresses of the run, and
nothing from the app's modules or its database. It proves what only the real
stack can: the life of the resource in one to three tests, every operation
called and read back, its tag in the title, and another tenant's answered 404
in one case. A critical flow is written \`smoke(…)\`.

A rule is not proved here. What a use-case or an entity refuses is asserted in
its own test, in \`domains/<domain>\`, by its code; an E2E file of more than six
tests is a finding (\`gate:e2e-wiring-only\`). Who may reach a route is one file
per audience, \`e2e/<audience>/access.e2e.test.ts\`: it sends every operation of
\`openapi/<audience>.json\` with no session, with a session of another app and
with one that holds no key. A new controller enters it by itself.

| Script | Target | Cases |
|---|---|---|
| \`pnpm test:e2e\` | this app, started by \`vitest.e2e.local.ts\` on the \`E2E_DATABASE_URL\` database | every case — every night |
| \`pnpm test:e2e:smoke\` | the same | the \`smoke(…)\` cases — every pull request |
| \`pnpm test:e2e:domains\` | the same, by domain in waves, the workers' handlers last | every case |
| \`pnpm e2e:up\` · \`e2e:run [domains…]\` · \`e2e:refresh [--api]\` · \`e2e:down\` | the local target left standing between runs | the domains asked, else every case |
| \`pnpm test:smoke\` | the stage of \`API_URL\`, \`TEST_API_KEY\`, \`STAGE\` | the \`smoke(…)\` cases — after every deploy |
| \`pnpm test:e2e:full\` | the same stage | every case — every night |

The backoffice's files sign in as an operator the test audience hands the
run (\`POST /test/runs/{run_id}/operators\`, through
\`src/testing/iam-test-operator.factory.ts\`), on every target.

The files of a worker share its modules: nothing in \`e2e/support\` keeps a
session, a person or a message in a module variable.

Controllers live in \`src/controllers/{audience}/{domain}/{resource}/\`, one
folder per resource: \`{resource}.controller.ts\` and its route contract,
\`{resource}.controller.contract.ts\`. A controller has no unit spec: what it
wires is proved through the real request, by
\`e2e/{audience}/{domain}/{resource}.e2e.test.ts\`.
The audience is the \`prefix\` — the OpenAPI document; the \`tag\` is the
resource, singular, never the audience again:

| Audience | Tag | Routes | Controller |
|---|---|---|---|
${signUpForm ? '| `auth` | `User` | `POST sign-up` | `controllers/auth/iam/account/account.controller.ts` |\n' : ''}| \`auth\` | \`Session\` | \`POST\` ${sessionRoutes} | \`controllers/auth/iam/session/session.controller.ts\` |
| \`auth\` | \`Invitation\` | \`GET invitations\` · \`POST invitation:accept\`${context.features.has('invite_link') ? ' · `invitation:send-code` · `invitation:verify`' : ''} | \`controllers/auth/iam/invitation/invitation.controller.ts\` |
${company ? '| `auth` | `Organization` | `GET organizations` · `POST organization` | `controllers/auth/iam/organization/organization.controller.ts` |\n' : ''}${password ? '| `auth` | `User` | `POST password-reset` | `controllers/auth/iam/password/password.controller.ts` |\n' : ''}| \`auth\` | \`OAuth\` | \`GET authorize\` · \`transaction\` · \`POST token\` · \`refresh\` | \`@turystack/nestjs-oauth\` |
${context.audiences.map((audience) => `| \`${audience}\` | \`Profile\` | \`GET profile\` · \`PATCH profile\` | \`controllers/${audience}/iam/profile/profile.controller.ts\` |\n| \`${audience}\` | \`Session\` | \`POST session:sign-out\` | \`controllers/${audience}/iam/session/session.controller.ts\` |`).join('\n')}

Each audience \`create\` writes also serves the person's \`sessions\` (list,
sign one out, \`sessions:revoke-others\`),${password ? ' `profile:change-password`,' : ''}
\`profile/impact\` and \`profile:delete-account\`,${context.features.has('sign_in_social') ? '\n`DELETE user-social-identities/{user_social_identity_id}`,' : ''}
${contactRoutes}. ${
      company
        ? `The console
manages its organization — \`organizations\`, \`members\`, \`invitations\`,
\`roles\`, \`permissions\`,${context.features.has('workspaces') ? ' `workspaces`, `session:switch-workspace`,' : ''} \`session:switch\` — and the backoffice
reads \`organizations\` and \`users\` across tenants.`
        : `The backoffice
manages the team — \`members\`, \`invitations\`, \`roles\`, \`permissions\` — and
reads every person, \`users\`.`
    }${
      context.features.has('audit')
        ? company
          ? ` Both read the
history, \`audit-events\`: the console its organization's, the backoffice the
whole platform's.`
          : ` It also
reads the history, \`audit-events\`.`
        : ''
    }${noticeRoutesOf(context.features)} An audience \`turystack add
audience\` writes later starts with its profile and sign-out alone.

Every audience with a profile signs the upload of the person's photo,
\`POST storage:sign-upload\`, a route of \`@turystack/nestjs-storage\`: the
browser sends the file straight to the bucket, and \`PATCH profile\` takes its
key in \`avatar_url\` — \`null\` removes the photo. A photo replaced or removed is
deleted from the bucket. Another kind of file is one more context of
\`src/storage/storage.contexts.ts\`.

\`src/controllers/auth/iam/\` establishes *who* the person is and hands that
to \`OAuthService.completeAuthorization\`. The authorization code, the PKCE
check and the session cookies all belong to \`@turystack/nestjs-oauth\` —
security code lives in a package that gets version bumps, not in a copy per
project.

The auth audience only signs people in. Each signed-in audience signs people
out of itself: its \`session/session.controller.ts\` hands the request to
\`src/oauth/session-sign-out.ts\`, which has \`OAuthSessionService\` revoke the
refresh token and expire both cookies, and ends the session the access token
names when the refresh token ended none.

The API writes no text to a person: it queues each notice, and errors leave as
codes, which each app words. The words of the e-mails are in
\`apps/workers/src/i18n/\`, one folder per locale (${context.locales.map((locale) => `\`${locale}\``).join(', ')}).
Here \`src/i18n/index.ts\` is only the list of locales: it resolves the one an
account is stored with, from \`Accept-Language\` when the account opens and from
the profile on a change.

## Idempotency

Every route that answers 201 runs once per \`Idempotency-Key\` and signed-in
person (\`src/idempotency/\`): a repeat within a day answers the first result,
and two at the same time create once. There is nothing to write on a route. The
web apps send the header on every POST (\`idempotentFetch\` of
\`${scope}/web-ui/client\`); a request without it runs every time. ${
      context.features.has('redis')
        ? `The keys
live in the Redis of \`REDIS_URL\`.`
        : `The keys
live in a DynamoDB table of their own, \`<stage>-${context.project}-idempotent-requests\`:
\`pnpm database:migrate\` creates it, here and on a stage. Without it the API
does not boot.`
    } The workers deduplicate their messages on another table.
${
  serverless
    ? `
## On a stage

\`pnpm build\` then \`pnpm --filter ./apps/${context.name} exec nestjs-serverless build\`
writes \`dist-functions/\`: one Lambda per audience and domain, and
\`plan.json\` with the gateway's routes. Nothing in memory outlives a request,
a request ends in 29 s, and a stage publishes no OpenAPI: the pull request's E2E
holds the server to the contract.
`
    : ''
}
## Running it

From the repository root:

\`\`\`bash
pnpm docker:up
pnpm build
pnpm database:generate && pnpm database:migrate && pnpm infra:local && pnpm database:seed
pnpm --filter ./apps/${context.name} dev
pnpm --filter ./apps/${context.name} test:e2e   # migrates, seeds and runs against E2E_DATABASE_URL
\`\`\`

\`pnpm build\` first: this app imports the domains by their package entry
points, which are \`dist\`.
`,
    ...generateApiE2eFiles({
      features: context.features,
      instance: context.instance,
      project: context.project,
    }),
    [APP_MODULE]: renderAppModule(context),
    ...renderAudienceModules(context),
    ...resolveTree(renderPlatformModules(context), context.features),
    'src/config/config.schema.ts': renderConfigSchema(context),
    'src/storage/storage.contexts.ts': renderStorageContexts(
      scope,
      context.audiences,
    ),
    ...generateIdempotencyFiles(scope),
    ...(serverless ? renderServerlessFiles(context) : {}),
    'src/database/seed.ts': `import { NestFactory } from '@nestjs/core'
import { SeedIam } from '${scope}/iam'

import { AppModule } from '@/app.module.js'

async function seed(): Promise<void> {
  const context = await NestFactory.createApplicationContext(AppModule, {
    logger: [
      'error',
      'warn',
      'log',
    ],
  })

  try {
    await context.get(SeedIam).execute()
  } finally {
    await context.close()
  }
}

await seed()
`,
    'src/main.ts': renderMain(context),
    'tsconfig.build.json': `${JSON.stringify(
      {
        compilerOptions: {
          composite: true,
          rootDir: './src',
          tsBuildInfoFile: './dist/.tsbuildinfo',
        },
        exclude: [
          'node_modules',
          'dist',
          '**/*.test.ts',
          // Local tooling that runs from source: nothing the API links.
          'src/contract/design.ts',
          'src/contract/openapi.ts',
        ],
        extends: './tsconfig.json',
        include: [
          'src/**/*.ts',
        ],
        references: [
          '../../packages/brand/tsconfig.build.json',
          '../../packages/database/tsconfig.build.json',
          '../../packages/oauth-clients/tsconfig.build.json',
          '../../domains/iam/tsconfig.build.json',
          ...(context.features.has('audit')
            ? [
                '../../domains/audit/tsconfig.build.json',
              ]
            : []),
        ].map((path) => ({
          path,
        })),
      },
      null,
      2,
    )}\n`,
    'tsconfig.json': `${JSON.stringify(
      {
        compilerOptions: {
          declaration: true,
          declarationMap: true,
          outDir: './dist',
          paths: {
            '@/*': [
              './src/*',
            ],
          },
        },
        exclude: [
          'node_modules',
          'dist',
        ],
        extends: '@turystack/backend-config/tsconfig.api.json',
        include: [
          'src/**/*.ts',
          'e2e/**/*.ts',
        ],
      },
      null,
      2,
    )}\n`,
    'vitest.config.ts': `import { mergeConfig } from 'vitest/config'

import { backend } from '@turystack/backend-config/vitest'

export default mergeConfig(
  backend({
    include: [
      'src/**/*.test.ts',
    ],
    setupFiles: [
      './vitest.setup.ts',
    ],
  }),
  {
    resolve: {
      tsconfigPaths: true,
    },
  },
)
`,
    // Read by the unit config, so a spec never restates it.
    'vitest.setup.ts': `import 'reflect-metadata'
`,
  }

  Object.assign(
    files,
    generateApiI18nFiles({
      baseLocale: context.baseLocale,
      locales: context.locales,
    }),
    generateNoticeSubjects({
      features: context.features,
      locales: context.locales,
    }),
  )

  for (const audience of context.audiences) {
    Object.assign(
      files,
      generateAudienceApiFiles(audience, scope, context.features),
    )
  }

  Object.assign(
    files,
    iamApiSources(context.features, context.audiences, {
      __SCOPE__: scope,
      ...contactTokensOf(context.features),
      __SIGN_UP_LANGUAGES__: signUpAsked.acceptLanguage,
      __SIGN_UP_LOCALE__: signUpAsked.expected,
      __TIME_ZONE__: marketOf(context.country).timeZone,
    }),
  )

  return files
}

/** The module of an audience `add audience` writes: its profile and its sign-out. */
export function addedAudienceModule(audience: string): GeneratedFiles {
  return {
    [apiModuleOf('audiences', audience).file]: renderAudienceModule(
      audience,
      baseControllersOf(audience),
    ),
  }
}

/**
 * One audience's surface in the API: its profile and session controllers —
 * in `controllers/{audience}/iam/`, each tagged by its resource (CTL-2) — and
 * their E2E tests. `create` and `add audience` both write it from here.
 * The audiences `create` writes then get the rest of the IAM model on top
 * (`iamApiSources`): their session controller lists and signs out the
 * person's sessions, beside the password, where there is one, and the
 * verification. An audience
 * added later starts with its profile and its sign-out alone.
 */
export function generateAudienceApiFiles(
  audience: string,
  scope: string,
  features: Features,
  namespace = audience,
  callers = callersOf(audience, features.has('company')),
): GeneratedFiles {
  const files = {
    [`e2e/${audience}/access.e2e.test.ts`]: renderAudienceAccessE2eTest(
      audience,
      callers,
    ),
    [`e2e/${audience}/iam/profile.e2e.test.ts`]:
      renderAudienceControllerE2eTest(
        audience,
        features.has('company'),
        namespace,
        callers,
      ),
    [`src/controllers/${audience}/iam/profile/profile.controller.ts`]:
      renderAudienceController(audience, scope, namespace),
    [`src/controllers/${audience}/iam/session/session.controller.ts`]:
      renderAudienceSessionController(audience, scope),
  }

  return resolveTree(files, features)
}
