import { translationEnvNames } from '../../../workspace/env-names.js'
import type { GeneratedFiles } from '../../../workspace/fs.js'
import { type Features, translationProviderOf } from '../questions/features.js'
import type { Answers } from '../questions/types.js'
import { IDEMPOTENCY_TABLE, idempotencyTable } from './idempotency.js'
import { REALTIME_AUTHORIZER_BUNDLE } from './notices.js'
import { socialProvidersOf } from './social-providers.js'

// turystack-proof:pattern-data — this file emits a repository as source text.

/** Where a repository declares its infrastructure, from its root. */
export const INFRA_FILE = 'infra/infra.ts'

/** `add audience` writes its site above this line. */
export const INFRA_SITES_MARKER = '    // turystack:infra-sites'

/** What sends a stage's e-mail: SES on the domain's zone, an SMTP server, or nothing yet. */
type EmailSender = 'none' | 'ses' | 'smtp'

/**
 * The keys a person puts in SSM for each stage before the first `up`: the
 * apps read them and nothing generates them — `email()` writes the sender
 * and the test inbox's domain itself, and refuses them here. The keys of a
 * social provider stay out — unset, they turn it off; declared,
 * the API verifies with them and the sign-in app's /config.json shows their
 * buttons.
 */
export function infraSecrets(
  sender: EmailSender,
  features: Features,
): string[] {
  const translationProvider = translationProviderOf(features)

  return [
    'ACCESS_SECRET',
    ...(sender === 'smtp'
      ? [
          'EMAIL_FROM',
          'SMTP_URL',
        ]
      : []),
    'TEST_API_KEY',
    ...(sender === 'ses'
      ? []
      : [
          'TEST_EMAIL_DOMAIN',
        ]),
    ...(translationProvider ? translationEnvNames(translationProvider) : []),
  ]
}

/** One site's entry, indented for its place in `sites`. */
export function infraSiteEntry(name: string, signIn = false): string {
  const key = /^[a-z_$][\w$]*$/iu.test(name) ? name : `'${name}'`

  return [
    `    ${key}: site({`,
    `      app: '${name}',`,
    ...(signIn
      ? [
          '      signIn: true,',
        ]
      : []),
    '    }),',
  ].join('\n')
}

/**
 * `infra/infra.ts`: where every app the repository is born with runs — the
 * API behind API Gateway with the Postgres it uses, both on one EC2 instance,
 * on ECS Fargate and RDS, or the API on Lambda beside that instance, each SPA on CloudFront, the blueprint on Amplify.
 * `@turystack/pipeline` renders the deploy workflows from it, and
 * `add audience` adds its site above the marker. The `tsconfig.json` beside
 * it is what `pnpm infra:check` typechecks it with.
 */
export function generateInfraFiles(context: {
  features: Features
  api: string
  blueprint: string
  /** The product's domain; empty until it is chosen, and every app keeps its AWS address. */
  domain: string
  hosting: Answers['hosting']
  /** The root's script; each database has its own after a colon. */
  migrate: string
  project: string
  region: string
  /** The root's script, run in the API's image. */
  seed: string
  signIn: string
  sites: string[]
  /** The stages answered; `prd` is always among them. */
  stages: readonly string[]
  /** The workers app: the e-mail consumer behind the bus. */
  workers: string
}): GeneratedFiles {
  const hasDomain = context.domain !== ''
  const serverless = context.hosting === 'serverless'
  const onHost = context.hosting !== 'managed'
  const redis = context.features.has('redis')
  // SES verifies the sender by records in the domain's zone.
  const sender: EmailSender = !context.features.has('email')
    ? 'none'
    : context.features.has('smtp')
      ? 'smtp'
      : hasDomain
        ? 'ses'
        : 'none'
  const domainGuide = hasDomain
    ? ` * deploy), check \`domain\` — with \`create\`, the bootstrap uses the Route 53
 * zone the account has, or makes it for a domain bought elsewhere and prints
 * the name servers for the registrar — run`
    : ` * deploy) and \`domain: { create: true, zone }\` once the domain is bought, run`
  const serverlessGuide = `
 *
 * \`runtime: 'serverless'\` runs the API as one Lambda per audience and domain
 * (\`apps/${context.api}/src/serverless.ts\`), and its migration as a task of the same image.
 * Every instance opens its own connections, so Postgres stays behind
 * PgBouncer, on one EC2 instance per stage backed up to S3; \`natGateways:
 * 'host'\` makes that instance the functions' way out. A stage that already ran
 * the API another way needs \`bootstrap\` again before its next \`up\`.`
  const serverGuide = `
 *
 * \`runtime: 'host'\` keeps the API and Postgres, behind PgBouncer, on one
 * EC2 instance per stage, backed up to S3 — t4g.medium is the smallest whose
 * memory holds them; \`natGateways: 'host'\` makes the same instance the
 * handlers' way out. Without these, a stage runs on Fargate and RDS.`
  const realtime = context.features.has('notice_realtime')
  const realtimeGuide = realtime
    ? `
 *
 * \`realtime\` is the stage's AppSync Events, one channel per person: the API
 * and the workers publish to it, and the authorizer — the bundle the workers'
 * build writes — says who may listen. It writes the REALTIME_EVENTS_* keys.`
    : ''
  const storageGuide = `
 *
 * \`storage()\` is the stage's private bucket of the files people send, and
 * the address the public ones are read at: it writes BUCKET_NAME and
 * CDN_BASE_URL (the root README, "Photos and other files").
 *
 * \`seed\` writes what the product itself needs — roles, permissions — in
 * every deploy, between the migration and the API: it must bear running again.`
  const translationProvider = translationProviderOf(context.features)
  const translationGuide = translationProvider
    ? `
 *
 * The workers translate the texts people write: TRANSLATION_PROVIDER is
 * ${translationProvider}, TRANSLATION_MODEL the id of one of its models and
 * ${translationEnvNames(translationProvider).at(-1)} its key.`
    : ''
  const social = socialProvidersOf(context.features)
  const socialGuide = context.features.has('sign_in_social')
    ? ` Social sign-in is
 * off until a provider's keys are declared in secrets and set in SSM:
${social.map((provider) => ` * - ${provider.environment.join(', ')}`).join('\n')}
 * What is declared turns the provider on in the API and its button on in
 * apps/auth.`
    : ''
  const hostGuide = serverless ? serverlessGuide : onHost ? serverGuide : ''
  const idempotencyGuide = redis
    ? `
 *
 * \`cache\` is the Redis of the API's idempotency keys, and writes REDIS_URL.`
    : `
 *
 * \`migrate.dynamodb\` brings the stage's DynamoDB tables to
 * packages/database/dynamodb.config.ts before the API starts, as a role that
 * reaches only the \`tables\` named here: a new one goes in both. Today, the
 * API's idempotency keys, in ${idempotencyTable('<stage>', context.project)}.`
  const smtpGuide = `
 *
 * The workers send through your SMTP server: EMAIL_FROM is the sender it
 * accepts, SMTP_URL is smtps://<user>:<password>@<host>:465 with both
 * URL-encoded. No stage has a test inbox without \`email()\`: an E2E case that
 * reads a mailbox runs only on the local AWS.`
  const sesGuide = `
 *
 * \`email()\` is each stage's SES sender (EMAIL_FROM) and its test inbox —
 * the mailbox every API task reads in the E2E suite — on the domain's zone.`
  const noSenderGuide = `
 *
 * Without a domain no stage has a sender: EMAIL_FROM is unset and no e-mail
 * leaves, the sign-in code included. With the zone, add \`email()\`: each
 * stage's SES sender and its test inbox — the mailbox every API task reads in
 * the E2E suite — which writes EMAIL_FROM and TEST_EMAIL_DOMAIN itself, so
 * take the second out of secrets.`
  const emailGuide =
    sender === 'smtp'
      ? smtpGuide
      : sender === 'ses'
        ? sesGuide
        : context.features.has('email')
          ? noSenderGuide
          : ''

  return {
    'infra.ts': `import {
  amplify,
  defineInfra,${
    sender === 'ses'
      ? `
  email,`
      : ''
  }
  network,
  postgres,${
    realtime
      ? `
  realtime,`
      : ''
  }${
    redis
      ? `
  redis,`
      : ''
  }
  service,
  site,
  storage,
  workers,
} from '@turystack/infra'

/**
 * Where this repository runs, on AWS, per stage. \`turystack-infra up --stage
 * <stage>\` deploys one of \`stages\`, with no
 * default — and every value an app reads is written to SSM under
 * /<stage>/${context.project}/. The deploy
 * workflows are rendered from this file and pipeline/pipeline.ts: change it
 * here and run \`pnpm pipeline:generate\`. Before the first deploy, set
 * \`repository: '<owner>/<name>'\` (the GitHub repository whose workflows may
${domainGuide}
 * \`pnpm exec turystack-infra bootstrap\` once with an administrator's
 * credentials — \`pnpm exec turystack-infra account\` first, on the day the
 * account is opened: AWS takes days to free what a new one may not do — and
 * put every secret below in each stage's SSM. The
 * blueprint's Amplify apps are created by that bootstrap: first install the
 * Amplify GitHub App on the repository's GitHub account and put a GitHub
 * token in /${context.project}/AMPLIFY_GITHUB_ACCESS_TOKEN — once; delete it
 * after (the @turystack/infra README, "The blueprint on Amplify"). \`workers\`
 * is the Lambda handlers' role and network — \`nestjs-events deploy\` creates
 * the bus, the e-mail queue with its DLQ and the rule between them — and
 * writes EVENT_BUS_NAME, the bus the API publishes to.${socialGuide}${hostGuide}${idempotencyGuide}${storageGuide}${emailGuide}${realtimeGuide}${translationGuide}
 */
export default defineInfra({
  api: service({
    app: '${context.api}',
    migrate: {${
      redis
        ? ''
        : `
      dynamodb: {
        command: '${context.migrate}:dynamodb',
        tables: [
          '${IDEMPOTENCY_TABLE}',
        ],
      },`
    }
      postgres: '${context.migrate}:postgres',
    },${
      onHost
        ? `
    runtime: '${serverless ? 'serverless' : 'host'}',`
        : ''
    }
    seed: '${context.seed}',
  }),
  blueprint: amplify({
    app: '${context.blueprint}',
  }),${
    redis
      ? `
  cache: redis(),`
      : ''
  }
  database: postgres(${
    onHost
      ? `{
    pooler: 'pgbouncer',
    runtime: 'host',
  }`
      : ''
  }),${
    hasDomain
      ? `
  domain: {
    create: true,
    zone: '${context.domain}',
  },`
      : ''
  }${
    sender === 'ses'
      ? `
  email: email(),`
      : ''
  }
  network: network(${
    onHost
      ? `{
    host: {
      instanceType: '${serverless ? 't4g.small' : 't4g.medium'}',
    },
    natGateways: 'host',
  }`
      : ''
  }),
  project: '${context.project}',${
    realtime
      ? `
  realtime: realtime({
    authorizer: {
      bundle: '${REALTIME_AUTHORIZER_BUNDLE}',
      environment: [
        'ACCESS_SECRET',
        'DATABASE_URL',
      ],
    },
    namespaces: [
      'user',
    ],
  }),`
      : ''
  }
  region: '${context.region}',
  secrets: [
${infraSecrets(sender, context.features)
  .map((name) => `    '${name}',`)
  .join('\n')}
  ],
  sites: {
${[
  infraSiteEntry(context.signIn, true),
  ...context.sites.map((name) => infraSiteEntry(name)),
].join('\n')}
${INFRA_SITES_MARKER}
  },
  stages: [
${context.stages.map((stage) => `    '${stage}',`).join('\n')}
  ],
  storage: storage(),
  workers: workers({
    app: '${context.workers}',
  }),
})
`,
    'tsconfig.json': `${JSON.stringify(
      {
        compilerOptions: {
          module: 'NodeNext',
          moduleResolution: 'NodeNext',
          noEmit: true,
          skipLibCheck: true,
          strict: true,
          target: 'ES2022',
          types: [],
        },
        include: [
          'infra.ts',
        ],
      },
      null,
      2,
    )}\n`,
  }
}
