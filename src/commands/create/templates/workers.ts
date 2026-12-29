import { renderBiomeConfig } from '../../../workspace/biome.js'
import {
  REALTIME_ENV_NAMES,
  translationEnvNames,
  WORKERS_WHATSAPP_CODE_ENV_NAMES,
  WORKERS_WHATSAPP_CUSTOMER_ACCOUNT_ENV_NAMES,
  WORKERS_WHATSAPP_ENV_NAMES,
  WORKERS_WHATSAPP_INVITATION_ENV_NAMES,
  WORKERS_WHATSAPP_NOTICE_ENV_NAMES,
} from '../../../workspace/env-names.js'
import type { GeneratedFiles } from '../../../workspace/fs.js'
import type { SupportedLocale } from '../../../workspace/locales.js'
import { type Features, translationProviderOf } from '../questions/features.js'
import { auditWorkerSources } from './audit.js'
import { generateWorkersI18nFiles } from './i18n.js'
import {
  localBusName,
  renderWorkersLocalEnv,
  workersE2eScript,
  workersInfraLocalScript,
} from './local-aws.js'
import {
  REALTIME_AUTHORIZER_BUNDLE,
  REALTIME_OPTIONS,
  realtimeWorkerSources,
} from './notices.js'
import { contactTokensOf } from './template-sources.js'
import {
  renderManifest,
  renderPackageBuildTsconfig,
  renderPackageTsconfig,
  sortedRecord,
} from './tsconfig.js'

// turystack-proof:pattern-data — this file emits an app as source text.

/** The content translator: the body is the library's, its provider the one answered. */
function translationWorkerSources(context: {
  features: Features
  project: string
  scope: string
}): GeneratedFiles {
  const provider = translationProviderOf(context.features)

  if (!provider) {
    return {}
  }

  return {
    'e2e/database-translation/translate-content.e2e.test.ts': `import { describe, expect } from 'vitest'

import { generateId } from '@turystack/fields/id'
import { TranslationRequested } from '@turystack/nestjs-database/translation'
import { createHandlerInvoker } from '@turystack/nestjs-events/testing'
import {
  outsideProduction,
  smoke,
  workersStage,
} from '@turystack/nestjs-testing/e2e'

const handlers = createHandlerInvoker({
  handlers: {
    'database-translation.translate-content': {
      domain: 'trl',
      event: TranslationRequested.name,
      handler: 'TranslateContentHandler',
      source: 'eventbridge-sqs',
    },
  },
  project: '${context.project}',
  stage: workersStage(),
  target: 'stage',
})

function translate(payload: unknown) {
  return handlers.invoke('database-translation.translate-content', {
    payload,
  })
}

// A row that does not exist ends at the database read, before any call: the
// stage's translator is proved wired without paying for a model.
describe('TranslateContentHandler (e2e)', () => {
  smoke.runIf(outsideProduction())(
    'acknowledges a request for a row that no longer exists, also when the queue hands it over twice @duplicate-delivery',
    async () => {
      const request = {
        revision: 1,
        row_id: generateId('rol'),
        table: 'iam_role',
      }

      expect((await translate(request)).batch_item_failures).toEqual([])
      expect((await translate(request)).batch_item_failures).toEqual([])
    },
  )

  smoke.runIf(outsideProduction())(
    'acknowledges an older request that arrives after a newer one @out-of-order',
    async () => {
      const request = {
        row_id: generateId('rol'),
        table: 'iam_role',
      }

      for (const revision of [
        2,
        1,
      ]) {
        const invocation = await translate({
          ...request,
          revision,
        })

        expect(invocation.batch_item_failures).toEqual([])
      }
    },
  )

  smoke.runIf(outsideProduction())(
    'hands a message that is not a translation request back to the queue',
    async () => {
      const invocation = await translate({
        row_id: '',
        table: 'iam_role',
      })

      expect(invocation.batch_item_failures).toHaveLength(1)
    },
  )
})
`,
    'src/database-translation/translate-content.handler.ts': `import { Module } from '@nestjs/common'
import { brand } from '${context.scope}/brand'
import { CONTENT_LOCALES } from '${context.scope}/database'
import { AiModule } from '@turystack/nestjs-ai'
import {
  TranslationHandler,
  TranslationModule,
  TranslationRequested,
} from '@turystack/nestjs-database/translation'
import { Handler, Serverless } from '@turystack/nestjs-events/workers'
import { LoggerService } from '@turystack/nestjs-logger'

import { AppWorkersModule } from '@/workers.module.js'

const metrics = new LoggerService('TranslateContentHandler')

@Handler(
  'eventbridge-sqs',
  {
    event: TranslationRequested,
  },
  {
    // A call to the provider may take a minute and is retried inside the
    // invocation: one row each, few at a time, keeps its rate limit in reach.
    function: {
      timeout: '5 minutes',
    },
    queue: {
      batchSize: 1,
      maxConcurrency: 5,
      maxReceive: 4,
    },
  },
)
class TranslateContentHandler extends TranslationHandler {}

@Module({
  imports: [
    AppWorkersModule,
    AiModule.register((config) => ({
      apiKeys: {
        ${provider}: config.get('${provider.toUpperCase()}_API_KEY'),
      },
      onMetric: (metric) => metrics.info('AI model called', metric),
      roles: {
        translator: {
${
  provider === 'anthropic'
    ? `          // A translation needs little thinking. Take it out for a model
          // without effort, such as Claude Haiku 4.5.
          effort: 'low',
`
    : ''
}          model: config.get('TRANSLATION_MODEL'),
          provider: config.get('TRANSLATION_PROVIDER'),
        },
      },
    })),
    TranslationModule.forRoot({
      glossary: [
        {
          keep: true,
          term: brand.name,
        },
      ],
      locales: CONTENT_LOCALES,
      onMetric: (metric) => metrics.info('Translation handled', metric),
      role: 'translator',
    }),
  ],
  providers: [
    TranslateContentHandler,
  ],
})
class TranslateContentModule {}

export const handler = Serverless.create(TranslateContentModule)
`,
  }
}

/** The folder of the workers app under `apps/`. */
export const WORKERS_APP_NAME = 'workers'

/**
 * `apps/workers` — the Lambda handlers, deployed by `nestjs-events deploy`
 * (SST) as `infra/infra.ts`'s `workers()`. It is born with the one handler
 * every project needs: the one that delivers what the domains tell people.
 * `NotificationService.send` publishes `NotificationRequested` after the
 * commit; the stage's bus rule hands it to one queue (with its DLQ), and
 * `SendNotificationHandler` finds the people, reads their preferences,
 * renders each channel and delivers it once. There is no in-memory bus in a
 * running
 * app: this app runs on a stage, on docker compose's Floci on a developer
 * machine (`infra:local`), or on a developer's own stage through
 * `workers:dev`. Only a unit test publishes in memory.
 */
export function generateWorkersFiles(context: {
  baseLocale: SupportedLocale
  dependencies: Record<string, string>
  devDependencies: Record<string, string>
  /** The repository's instance number: Floci's port is derived from it. */
  instance: number
  locales: readonly SupportedLocale[]
  project: string
  scope: string
  features: Features
}): GeneratedFiles {
  const whatsAppCode = context.features.has('phone_proof')
  const whatsAppNotice = context.features.has('notice_whatsapp')
  const whatsAppInvitation = context.features.has('invite_whatsapp')
  const whatsAppCustomerAccount = context.features.has(
    'customer_notice_whatsapp',
  )
  const whatsApp =
    whatsAppCode ||
    whatsAppNotice ||
    whatsAppInvitation ||
    whatsAppCustomerAccount
  const realtime = context.features.has('notice_realtime')
  const translationProvider = translationProviderOf(context.features)
  const whatsAppReadme = whatsApp
    ? `
WhatsApp goes through Meta's Cloud API with \`WHATSAPP_DELIVERY=meta\`, or
stays in the local inbox with \`local\` (the default). Each message is a
template approved in WhatsApp Manager, and with \`meta\` the handler does not
boot while the name or the languages of one is empty:
${[
  ...(whatsAppCode
    ? [
        'the one-time code, of the authentication category, in\n`WHATSAPP_OTP_TEMPLATE_NAME` and `WHATSAPP_OTP_TEMPLATE_LANGUAGES`',
      ]
    : []),
  ...(whatsAppInvitation
    ? [
        'the invitation, a utility one whose button opens the sign-in app with a variable at the end of its address, in\n`WHATSAPP_INVITATION_TEMPLATE_NAME` and `WHATSAPP_INVITATION_TEMPLATE_LANGUAGES`',
      ]
    : []),
  ...(whatsAppCustomerAccount
    ? [
        'the account the team opened for a customer, a utility one with no variable, in\n`WHATSAPP_CUSTOMER_ACCOUNT_TEMPLATE_NAME` and `WHATSAPP_CUSTOMER_ACCOUNT_TEMPLATE_LANGUAGES`',
      ]
    : []),
  ...(whatsAppNotice
    ? [
        'the notice of a new sign-in, a utility one whose body has one variable, in\n`WHATSAPP_NEW_SIGN_IN_TEMPLATE_NAME` and `WHATSAPP_NEW_SIGN_IN_TEMPLATE_LANGUAGES`',
      ]
    : []),
].join(';\n')}.
`
    : ''
  const realtimeReadme = realtime
    ? `
What a person's app hears goes to their own channel of the stage's AppSync
Events (\`/user/<user_id>\`), created by \`realtime()\` of \`infra/infra.ts\`,
which writes the \`REALTIME_EVENTS_*\` keys. \`src/realtime/realtime-authorizer.ts\`
is the Lambda that says who may listen: it checks the access token and the
session, and \`realtime-authorizer.build.mjs\` bundles it into
\`${REALTIME_AUTHORIZER_BUNDLE}\` at the end of the build. Without an endpoint
the event stays in the process, which is how a developer machine runs.
`
    : ''
  const whatsAppOptions = whatsApp
    ? `
  // WHATSAPP_DELIVERY=local (the default) never calls Meta: the message is
  // kept in the local inbox, and printed here under \`sst dev\`.
  whatsapp: {
    accessToken: config.get('WHATSAPP_ACCESS_TOKEN'),
    delivery: config.get('WHATSAPP_DELIVERY'),
    phoneNumberId: config.get('WHATSAPP_PHONE_NUMBER_ID'),
  },`
    : ''
  const channelEnv = [
    ...(whatsApp ? WORKERS_WHATSAPP_ENV_NAMES : []),
    ...(whatsAppCode ? WORKERS_WHATSAPP_CODE_ENV_NAMES : []),
    ...(realtime ? REALTIME_ENV_NAMES : []),
    ...(translationProvider ? translationEnvNames(translationProvider) : []),
  ]
    .map((name) => `\n    '${name}',`)
    .join('')
  const templateNames = [
    ...(whatsAppInvitation ? WORKERS_WHATSAPP_INVITATION_ENV_NAMES : []),
    ...(whatsAppCustomerAccount
      ? WORKERS_WHATSAPP_CUSTOMER_ACCOUNT_ENV_NAMES
      : []),
    ...(whatsAppNotice ? WORKERS_WHATSAPP_NOTICE_ENV_NAMES : []),
  ]
  const templateEnv =
    templateNames.length > 0
      ? `
  // The templates, as approved in WhatsApp Manager: empty counts as unset.${templateNames
    .map(
      (name) => `
  ${name}: z.preprocess(unsetWhenEmpty, z.string().optional()),`,
    )
    .join('')}`
      : ''

  const audited = context.features.has('audit')
  const smtp = context.features.has('smtp')
  const liveSender = smtp
    ? `handler sends through your SMTP server with \`EMAIL_FROM\` and \`SMTP_URL\`.
Without \`EMAIL_FROM\` it prints each e-mail here instead.`
    : `handler sends through SES with \`EMAIL_FROM\`, an identity SES
verified — in the SES sandbox, only to verified addresses. Without
\`EMAIL_FROM\` it prints each e-mail here instead.`
  const transport = smtp
    ? `transport: config.get('SMTP_URL')
      ? {
          smtp: {
            url: config.get('SMTP_URL'),
          },
        }
      : {
          ses: {},
        },`
    : `transport: {
      ses: {
        configurationSetName: config.get('SES_CONFIGURATION_SET'),
      },
    },`

  return {
    ...generateWorkersI18nFiles({
      baseLocale: context.baseLocale,
      features: context.features,
      locales: context.locales,
    }),
    ...auditWorkerSources(context),
    ...realtimeWorkerSources(context),
    ...translationWorkerSources(context),
    'biome.jsonc': renderBiomeConfig({
      kind: 'backend',
      nested: true,
      scope: context.scope,
    }),
    'docker.env': renderWorkersLocalEnv(context.project, context.features),
    'e2e/notifications/send-notification.e2e.test.ts': `import { describe, expect } from 'vitest'

import { generateId } from '@turystack/fields/id'
import { createHandlerInvoker } from '@turystack/nestjs-events/testing'
import { NotificationRequested } from '@turystack/nestjs-notifications'
import {
  TEST_MESSAGE_HEADER,
  TEST_RUN_EMAIL_HEADER,
} from '@turystack/nestjs-testing'
import {
  eventually,
  outsideProduction,
  smoke,
  testRun,
  workersStage,
} from '@turystack/nestjs-testing/e2e'

const handlers = createHandlerInvoker({
  handlers: {
    'notifications.send-notification': {
      domain: 'ntf',
      event: NotificationRequested.name,
      handler: 'SendNotificationHandler',
      source: 'eventbridge-sqs',
    },
  },
  project: '${context.project}',
  stage: workersStage(),
  target: 'stage',
})

function codeRequest(to: string, identifier: string, code: string) {
  const payload = {
    code,
    purpose: '${contactTokensOf(context.features).__OTP_PURPOSE__}',
  }

  return {
    actor_user_id: null,
    // What the API's send adds inside a run of the test audience: the run, and
    // the template with its payload, so the mailbox reads the code a person would.
    email_headers: {
      [TEST_MESSAGE_HEADER]: Buffer.from(
        JSON.stringify({
          ...payload,
          template: 'iam.code',
          to,
        }),
        'utf8',
      ).toString('base64'),
      [TEST_RUN_EMAIL_HEADER]: testRun().runId,
    },
    identifier,
    organization_id: null,
    payload,
    recipients: {
      contacts: [
        {
          email: to,
          locale: 'en',
          phone: null,
        },
      ],
      kind: 'people',
      user_ids: [],
    },
    topic: 'iam.code',
    workspace_id: null,
  }
}

async function sendNotification(request: ReturnType<typeof codeRequest>) {
  const invocation = await handlers.invoke('notifications.send-notification', {
    payload: request,
  })

  expect(invocation.batch_item_failures).toEqual([])
  expect(invocation.error).toBeUndefined()
}

function codesTo(to: string, count: number) {
  return eventually(
    async () =>
      (await testRun().messagesTo(to)).map(
        (message) => (message as unknown as { code: string }).code,
      ),
    (codes) => codes.length >= count,
    {
      what: \`\${count} code e-mail(s) for \${to} in the run's mailbox\`,
    },
  )
}

describe('SendNotificationHandler (e2e)', () => {
  smoke.runIf(outsideProduction())(
    'renders the code e-mail of the topic and delivers it to the contact’s address',
    async () => {
      const to = testRun().address('send-notification')

      await sendNotification(codeRequest(to, generateId('otp'), '482913'))

      await expect(codesTo(to, 1)).resolves.toEqual([
        '482913',
      ])
    },
  )

  smoke.runIf(outsideProduction())(
    'delivers a request once when the queue hands it over twice @duplicate-delivery',
    async () => {
      const to = testRun().address('send-notification-twice')
      const request = codeRequest(to, generateId('otp'), '531207')

      await sendNotification(request)
      await sendNotification(request)

      await expect(codesTo(to, 1)).resolves.toEqual([
        '531207',
      ])
      expect(await testRun().messagesTo(to)).toHaveLength(1)
    },
  )

  smoke.runIf(outsideProduction())(
    'delivers two requests that arrive in the reverse order they were made @out-of-order',
    async () => {
      const to = testRun().address('send-notification-reordered')

      await sendNotification(codeRequest(to, generateId('otp'), '200002'))
      await sendNotification(codeRequest(to, generateId('otp'), '100001'))

      const codes = await codesTo(to, 2)

      expect([
        ...codes,
      ].sort()).toEqual([
        '100001',
        '200002',
      ])
    },
  )
})
`,
    'package.json': renderManifest({
      dependencies: sortedRecord(context.dependencies),
      devDependencies: sortedRecord(context.devDependencies),
      engines: {
        node: '>=24',
      },
      name: `${context.scope}/${WORKERS_APP_NAME}`,
      private: true,
      scripts: {
        alias: 'tsc-alias -p tsconfig.build.json',
        build: `tsc -b tsconfig.build.json && tsc-alias -p tsconfig.build.json${realtime ? ' && node realtime-authorizer.build.mjs' : ''}`,
        // What a stage deploys, created on docker compose's Floci: Floci's
        // endpoint and test keys, never a profile or an AWS config file.
        'infra:local': workersInfraLocalScript(context.instance),
        test: 'vitest run',
        'test:coverage': 'vitest run --coverage',
        // One E2E suite, two targets: `test:e2e` invokes the handlers of the
        // `e2e` stage on Floci, which the API's local target provisions;
        // `test:smoke` and `test:e2e:full` a deployed stage's.
        'test:e2e': workersE2eScript(context.instance),
        'test:e2e:full': 'vitest run --config vitest.e2e.full.config.ts',
        'test:smoke': 'vitest run --config vitest.smoke.config.ts',
        typecheck: 'tsc --noEmit',
        // `sst dev` on your own stage: `pnpm workers:dev --stage joao`. Not
        // `dev`, which the root `pnpm dev` runs: that one never reaches AWS.
        'workers:dev': 'nestjs-events dev',
        // The SST stack, from the compiled handlers: what deploy runs first.
        'workers:generate': 'nestjs-events generate',
      },
      type: 'module',
      version: '0.0.0',
    }),
    'README.md': `# ${context.scope}/${WORKERS_APP_NAME}

The Lambda handlers, one per \`*.handler.ts\`, deployed per stage by
\`nestjs-events deploy --stage <stage>\` (the pipeline's deploy workflow), as
\`infra/infra.ts\` declares with \`workers({ app: '${WORKERS_APP_NAME}' })\`.

| Handler | Source | What it does |
| --- | --- | --- |
| \`notifications/send-notification.handler.ts\` | \`eventbridge-sqs\` on \`NotificationRequested\` | delivers what the domains tell people: the bus rule → one queue → its DLQ → finds the people of the topic, reads their preferences, renders each channel in their language and delivers it, once per request \`identifier\`, person and channel |${
      audited
        ? `
| \`domains/audit/consumers/record-audit-event.handler.ts\` | \`eventbridge-sqs\` on every event of the project | writes the history: each fact the catalogue of \`${context.scope}/audit\` declares becomes one row, once; any other is acknowledged untouched |`
        : ''
    }${
      translationProvider
        ? `
| \`database-translation/translate-content.handler.ts\` | \`eventbridge-sqs\` on \`TranslationRequested\` | writes a text in the languages it was not written in, one row at a time, with \`TRANSLATION_PROVIDER\` (\`${translationProvider}\` on a stage, \`local\`, with no AI, on a developer machine) |`
        : ''
    }
${whatsAppReadme}${realtimeReadme}
Every other handler is one file, \`<domain>\` the package of \`domains/\` whose
use-case it calls: the \`@Handler\` class, its module and
\`export const handler\`. What triggers it says where it lives:

- \`src/domains/<domain>/consumers/<name>.handler.ts\` — an event, a file or a
  table's change;
- \`src/domains/<domain>/schedulers/<name>.handler.ts\` — a schedule.

It has no unit test — the use-case has them; \`pnpm gate\` refuses any other
place.

A use-case never delivers anything itself: it calls
\`notificationService.send\` with a topic of its domain, which publishes
\`NotificationRequested\` after its transaction commits (nothing on a
rollback). A new topic is one line in \`src/notifications/notification-topics.ts\`:
its domain's list, read by who asks and by who delivers. A handler whose
use-case notifies imports \`AppNotificationsSenderModule\`, which only publishes
the request; \`AppNotificationsModule\`, with the templates and the providers, is
\`SendNotificationHandler\`'s alone, and the two never meet in one handler. Who a team topic reaches is \`IamNotificationRecipients\`,
from \`${context.scope}/iam\`. There is no in-memory bus in a running app: on a developer machine
this app runs on docker compose's Floci (\`pnpm infra:local\`, below) and
sends through Floci's SES, where the test inbox reads it; on a stage it runs
on AWS. Only a unit test publishes in memory
(\`PublisherTestingModule\` of \`@turystack/nestjs-events/testing\`).

\`pnpm workers:dev --stage <yours>\` (here or at the root) runs it through
\`sst dev\` on your own stage, never \`dev\`, \`stg\`, \`prd\` or another of
\`infra/infra.ts\`: SST deploys the bus and the queues, and each handler runs on this machine with the root
\`.env\`. It needs \`AWS_PROFILE\` and \`AWS_REGION\`. The API reaches it with
\`EVENT_BUS_NAME=<yours>-${context.project}-bus\` in the root \`.env\`, and the
${liveSender}

\`pnpm infra:local\` (here or at the root, with \`pnpm docker:up\` first)
creates the same stack on docker compose's Floci, the local AWS, under the
names a stage gets (\`local-${context.project}-…\`): the bus, the workers role,
and per handler its DLQ, queue, log group, function, rule and mapping. It runs
\`nestjs-events local --stage local\`, which refuses any endpoint that is not
this machine and any keys but Floci's \`test\`/\`test\`, updates what changed,
removes the rules, functions and schedules no handler declares any more, and
prints a table of what exists. The functions read the root \`.env\` with
\`docker.env\` over it (Postgres at \`postgres:5432\`, \`STAGE=local\`, the
sender Floci's ready hook verifies) — nothing secret; every other key, the AI
provider's included, comes from the root \`.env\`, and the run prints each
key with its value masked. \`EVENT_BUS_NAME=${localBusName(context.project)}\`
and \`AWS_ENDPOINT_URL\` (Floci's endpoint) in the root \`.env\` make the API,
the seed and the local E2E target publish there; without them, or with Floci
down, they refuse to boot.

Every e-mail wears the brand's layout (\`${context.scope}/brand\`): it opens
with the product's name, and every stage but \`prd\` (\`STAGE\`) prints a banner across its top that marks
it a test.

Each handler has its E2E under \`e2e/\`, its path mirrored: it invokes the
deployed function (\`createHandlerInvoker\`) and reads the run's mailbox —
\`pnpm test:e2e\` on the \`e2e\` stage of docker compose's Floci,
\`pnpm test:smoke\` on a stage after a deploy, \`pnpm test:e2e:full\` every
night. It never invokes in \`prd\`.

Every handler imports \`AppWorkersModule\` (\`src/workers.module.ts\`), which
registers once the configuration, the context, the logger, the messages, the
database and the project the SST stack is generated from.
\`pnpm workers:generate\` writes that stack from the compiled handlers.
`,
    'src/config/config.schema.ts': `${
      templateNames.length > 0
        ? `import { z } from 'zod'

`
        : ''
    }import { defineConfigSchema, envSchema } from '@turystack/nestjs-config'
${
  templateNames.length > 0
    ? `
const unsetWhenEmpty = (value: unknown) => (value === '' ? undefined : value)
`
    : ''
}
export const configSchema = defineConfigSchema({
  ...envSchema(
    'NODE_ENV',
    'STAGE',
    'LOG_LEVEL',
    'EMAIL_FROM',
    '${smtp ? 'SMTP_URL' : 'SES_CONFIGURATION_SET'}',
    'DATABASE_URL',${channelEnv}
  ),${templateEnv}
})

declare module '@turystack/nestjs-config' {
  interface ConfigSchemaRegistry {
    schema: typeof configSchema
  }
}
`,
    'src/notifications/notification-topics.test.ts': `import { describe, expect, it } from 'vitest'

import { notificationTopics } from '@/notifications/notification-topics.js'

describe('notificationTopics', () => {
  it('registers each topic once, and those of every domain that notifies', () => {
    const ids = notificationTopics.map((topic) => topic.id)

    expect(new Set(ids).size).toBe(ids.length)
    expect(ids).not.toHaveLength(0)
    expect(ids.filter((id) => !id.startsWith('iam.'))).toEqual([])
  })
})
`,
    'src/notifications/notification-topics.ts': `import { iamTopics } from '${context.scope}/iam'
import type { AnyTopic } from '@turystack/nestjs-notifications'

export const notificationTopics: readonly AnyTopic[] = [
  ...iamTopics,
]
`,
    'src/notifications/notifications-sender.module.ts': `import { NotificationsSenderModule${realtime ? ', realtimeOptionsOf' : ''} } from '@turystack/nestjs-notifications'

import { notificationTopics } from '@/notifications/notification-topics.js'

export const AppNotificationsSenderModule = NotificationsSenderModule.forRoot(${
      realtime
        ? `(config) => ({
  ${REALTIME_OPTIONS}
  topics: notificationTopics,
}))`
        : `{
  topics: notificationTopics,
})`
    }
`,
    'src/notifications/notifications.module.ts': `import { emailBrand } from '${context.scope}/brand'
import { IamNotificationRecipients } from '${context.scope}/iam'
import { isLiveEnvironment } from '@turystack/nestjs-events/workers'
import { I18nService } from '@turystack/nestjs-i18n'
import { NotificationsModule${realtime ? ', realtimeOptionsOf' : ''} } from '@turystack/nestjs-notifications'

import { notificationTopics } from '@/notifications/notification-topics.js'

export const AppNotificationsModule = NotificationsModule.forRoot((config) => ({
  email: {
    from: config.get('EMAIL_FROM'),
    layout: {
      brand: emailBrand(),
      stage: config.get('STAGE'),
    },
    ${transport}
  },
  i18n: I18nService,
  printInMemoryMessages: isLiveEnvironment(),${
    realtime
      ? `
  ${REALTIME_OPTIONS}`
      : ''
  }
  recipients: IamNotificationRecipients,
  topics: notificationTopics,${whatsAppOptions}
}))
`,
    'src/notifications/send-notification.handler.ts': `import { Module } from '@nestjs/common'
import { iamNotificationProviders } from '${context.scope}/iam'
import { Handler, Serverless } from '@turystack/nestjs-events/workers'
import {
  NotificationHandler,
  NotificationRequested,
} from '@turystack/nestjs-notifications'
import { NotificationsPostgresqlModule } from '@turystack/nestjs-notifications/postgresql'

import { AppNotificationsModule } from '@/notifications/notifications.module.js'
import { AppWorkersModule } from '@/workers.module.js'

@Handler(
  'eventbridge-sqs',
  {
    event: NotificationRequested,
  },
  {
    queue: {
      maxReceive: 4,
    },
  },
)
class SendNotificationHandler extends NotificationHandler {}

@Module({
  imports: [
    AppWorkersModule,
    NotificationsPostgresqlModule.register(),
    AppNotificationsModule,
  ],
  providers: [
    ...iamNotificationProviders,
    SendNotificationHandler,
  ],
})
class SendNotificationModule {}

export const handler = Serverless.create(SendNotificationModule)
`,
    'src/workers.module.ts': `import { Module } from '@nestjs/common'
${audited ? `import { auditTables } from '${context.scope}/audit'\n` : ''}import { databaseRelations, databaseSchema } from '${context.scope}/database'
import { iamTables } from '${context.scope}/iam'
import { ConfigModule } from '@turystack/nestjs-config'
import { ContextModule } from '@turystack/nestjs-context'
import { DatabaseModule } from '@turystack/nestjs-database'
import { WorkersModule } from '@turystack/nestjs-events/workers'
import { I18nModule } from '@turystack/nestjs-i18n'
import { LoggerModule } from '@turystack/nestjs-logger'

import { configSchema } from '@/config/config.schema.js'
import { baseLocale, locales, messages } from '@/i18n/index.js'

/**
 * What every handler needs, registered once: the configuration, the context,
 * the logger, the messages, the database and the workers' runtime. A handler
 * imports it and adds only the operations it runs.
 */
@Module({
  imports: [
    ConfigModule.register({
      envFilePath: '../../.env',
      schema: configSchema,
    }),
    ContextModule.register(),
    LoggerModule.register((config) => ({
      adapter: 'cloudwatch',
      cloudwatch: {
        mode: 'stdout',
        service: '${WORKERS_APP_NAME}',
        stage: config.get('STAGE'),
      },
      level: config.get('LOG_LEVEL'),
    })),
    I18nModule.forRoot({
      fallback: baseLocale,
      locales,
      messages,
    }),
    DatabaseModule.register(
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
    ),
    WorkersModule.register({
      project: '${context.project}',
    }),
  ],
})
export class AppWorkersModule {}
`,
    'tsconfig.build.json': renderPackageBuildTsconfig(
      [
        '../../packages/brand/tsconfig.build.json',
        '../../packages/database/tsconfig.build.json',
        '../../domains/iam/tsconfig.build.json',
        ...(audited
          ? [
              '../../domains/audit/tsconfig.build.json',
            ]
          : []),
      ],
      {
        e2e: true,
      },
    ),
    'tsconfig.json': renderPackageTsconfig({
      e2e: true,
    }),
    'vitest.config.ts': `import { mergeConfig } from 'vitest/config'

import { backend } from '@turystack/backend-config/vitest'

export default mergeConfig(
  backend({
    include: [
      'src/**/*.test.ts',
    ],
  }),
  {
    resolve: {
      tsconfigPaths: true,
    },
  },
)
`,
    'vitest.e2e.config.ts': `import { mergeConfig } from 'vitest/config'

import { e2eConfig } from '@turystack/nestjs-testing/e2e/vitest'

export default mergeConfig(
  e2eConfig({
    emulatorOnly: true,
    localSetup: '../api/vitest.e2e.local.ts',
    root: import.meta.dirname,
    suite: 'full',
    target: 'local',
  }),
  {
    resolve: {
      tsconfigPaths: true,
    },
  },
)
`,
    'vitest.e2e.full.config.ts': `import { e2eConfig } from '@turystack/nestjs-testing/e2e/vitest'

export default e2eConfig({
  environmentFile: '../../.env',
  root: import.meta.dirname,
  suite: 'full',
  target: 'stage',
})
`,
    'vitest.smoke.config.ts': `import { e2eConfig } from '@turystack/nestjs-testing/e2e/vitest'

export default e2eConfig({
  environmentFile: '../../.env',
  root: import.meta.dirname,
  suite: 'smoke',
  target: 'stage',
})
`,
  }
}
