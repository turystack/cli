import { describe, expect, it } from 'vitest'

import { type Features, featuresOf } from '../questions/features.js'
import { generateEventsFiles, iamEventCatalogueOf } from './events.js'
import { generateIamFiles } from './iam.js'
import { generateWorkersFiles } from './workers.js'

// The fullest shape: every table, route and permission the model has.
const WORKSPACES = featuresOf({
  invite_scope: 'workspaces',
  tenancy: 'workspaces',
})

/** Both contacts required, the e-mail proved in the profile. */
const BOTH_CONTACTS = featuresOf({
  contact: 'both',
  email_code: 'later',
  phone_code: 'before',
  tenancy: 'workspaces',
})

/** What each `*.event.ts` of the domain declares, as `create` writes it. */
function declaredIn(features: Features, pattern: RegExp): string[] {
  const files = generateIamFiles({
    dependencies: {},
    devDependencies: {},
    features,
    scope: '@acme',
  })

  return Object.entries(files)
    .filter(([path]) => /^src\/entities\/.*\.event\.ts$/u.test(path))
    .flatMap(([, source]) =>
      [
        ...source.matchAll(pattern),
      ].map((match) => match[1] ?? ''),
    )
}

describe('packages/events', () => {
  const files = generateEventsFiles({
    dependencies: {},
    devDependencies: {},
    features: WORKSPACES,
    project: 'acme',
    scope: '@acme',
  })

  it.each([
    WORKSPACES,
    BOTH_CONTACTS,
  ])('catalogues every event IAM declares, once', (features) => {
    const catalogued = iamEventCatalogueOf(features).map(
      (entry) => entry.constant,
    )

    expect(
      [
        ...catalogued,
      ].sort(),
    ).toEqual(
      declaredIn(features, /export const ([A-Z]\w+) = defineEvent\(/gu).sort(),
    )
    expect(new Set(catalogued).size).toBe(catalogued.length)
  })

  it('names every IAM event <domain>.<entity>_<past>', () => {
    const names = declaredIn(BOTH_CONTACTS, /defineEvent\(\s*'([^']+)'/gu)

    expect(names.length).toBe(iamEventCatalogueOf(BOTH_CONTACTS).length)

    for (const name of names) {
      expect(name).toMatch(/^iam\.[a-z]+(?:_[a-z]+)*_[a-z]+$/)
    }
  })

  it('writes the blueprint AsyncAPI from the catalogue, the notification request included', () => {
    const document = files['scripts/document.ts'] ?? ''

    // The blueprint's folder and the title are the project's own, read when it runs.
    expect(document).toContain('  turystack.blueprint,')
    expect(document).toContain(
      "import brandData from '@acme/brand/brand.json' with { type: 'json' }",
    )
    expect(document).toMatch(/title: `\$\{brandData\.name\} events`,/u)
    expect(document).not.toContain('Acme')
    expect(files['src/events.constants.ts']).toContain(
      'event: NotificationRequested',
    )
    expect(files['src/events.constants.ts']).toContain(
      "publishedBy: 'CreateRoleUseCase'",
    )
  })
})

describe('apps/workers', () => {
  const files = generateWorkersFiles({
    baseLocale: 'en',
    dependencies: {},
    devDependencies: {},
    features: WORKSPACES,
    instance: 48213,
    locales: [
      'en',
    ],
    project: 'acme',
    scope: '@acme',
  })

  it('delivers every notification with the library handler, on one queue', () => {
    const handler =
      files['src/notifications/send-notification.handler.ts'] ?? ''

    expect(handler).toContain("'eventbridge-sqs'")
    expect(handler).toContain('event: NotificationRequested')
    expect(handler).toContain(
      'class SendNotificationHandler extends NotificationHandler {}',
    )
    expect(handler).toContain('NotificationsPostgresqlModule.register(),')
    expect(handler).toContain('...iamNotificationProviders,')
    expect(handler).toContain(
      'export const handler = Serverless.create(SendNotificationModule)',
    )
    expect(files['src/config/config.schema.ts']).toContain("'DATABASE_URL',")
  })

  it('declares the brand, the topics and who a topic reaches once, for every handler', () => {
    const module = files['src/notifications/notifications.module.ts'] ?? ''

    expect(module).toContain(
      'export const AppNotificationsModule = NotificationsModule.forRoot(',
    )
    expect(module).toContain('topics: notificationTopics,')
    expect(files['src/notifications/notification-topics.ts']).toContain(
      '...iamTopics,',
    )
    expect(module).toContain('recipients: IamNotificationRecipients,')
    // Body and recipient reach stdout: only a handler `sst dev` runs here.
    expect(module).toContain('printInMemoryMessages: isLiveEnvironment(),')
  })

  it('gives a handler that only notifies a sender with the same topics and nothing that delivers', () => {
    const sender = files['src/notifications/notifications-sender.module.ts']

    expect(sender).toContain(
      'export const AppNotificationsSenderModule = NotificationsSenderModule.forRoot({\n  topics: notificationTopics,\n})',
    )
    expect(sender).not.toMatch(/NotificationsModule|brand|email/u)
  })

  it('sends a new handler where the gate accepts it', () => {
    const readme = files['README.md'] ?? ''

    expect(readme).toContain('src/domains/<domain>/consumers/<name>.handler.ts')
    expect(readme).toContain(
      'src/domains/<domain>/schedulers/<name>.handler.ts',
    )
    expect(readme).not.toContain('src/domains/<domain>/<name>.handler.ts')
  })

  /** The root `pnpm dev` runs every `dev`: the AWS one must not be named so. */
  it('runs sst dev as workers:dev, never as dev', () => {
    const { scripts } = JSON.parse(files['package.json'] ?? '{}') as {
      scripts: Record<string, string>
    }

    expect(scripts['workers:dev']).toBe('nestjs-events dev')
    expect(scripts).not.toHaveProperty('dev')
    expect(files['README.md']).toContain('pnpm workers:dev --stage <yours>')
    expect(files['README.md']).not.toContain('runs on a stage only')
  })

  /** `nestjs-events local` signs with Floci's keys, from an environment with nothing of an account. */
  it('provisions on Floci with infra:local, in an environment with no account in it', () => {
    const { scripts } = JSON.parse(files['package.json'] ?? '{}') as {
      scripts: Record<string, string>
    }
    const script = scripts['infra:local'] ?? ''

    expect(script).toMatch(
      /^env -u AWS_PROFILE -u AWS_DEFAULT_PROFILE -u AWS_SESSION_TOKEN /u,
    )
    expect(script).toContain(
      `AWS_ENDPOINT_URL=http://127.0.0.1:$${'{'}FLOCI_PORT:-48214}`,
    )
    expect(script).toContain(
      'AWS_ACCESS_KEY_ID=test AWS_SECRET_ACCESS_KEY=test',
    )
    expect(script).toContain(
      'AWS_CONFIG_FILE=/dev/null AWS_SHARED_CREDENTIALS_FILE=/dev/null',
    )
    expect(script).toContain('AWS_EC2_METADATA_DISABLED=true')
    expect(script).toMatch(
      /nestjs-events local --stage local --env-file \.\.\/\.\.\/\.env --env-file docker\.env$/u,
    )
    expect(files['README.md']).toContain('pnpm infra:local')
    expect(files['README.md']).toContain('EVENT_BUS_NAME=local-acme-bus')
  })

  it('gives the functions on Floci a docker.env with no secret of its own', () => {
    const env = files['docker.env'] ?? ''

    expect(env).toContain(
      'DATABASE_URL=postgres://acme:acme@postgres:5432/acme',
    )
    expect(env).toContain('STAGE=local')
    expect(env).toContain('EMAIL_FROM=no-reply@acme.local')
    expect(env).not.toMatch(/SECRET|API_KEY|TOKEN|AWS_/u)
  })

  it('registers the project once, in the module every handler imports', () => {
    expect(files['src/workers.module.ts']).toContain(
      'export class AppWorkersModule {}',
    )
    expect(files['src/workers.module.ts']).toContain("project: 'acme'")
  })
})
