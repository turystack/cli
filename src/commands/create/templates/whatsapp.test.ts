import { describe, expect, it } from 'vitest'

import { apiModulesOf } from '../../../testing/api-modules.js'
import { DEFAULT_FEATURES, featuresOf } from '../questions/features.js'
import { generateApiFiles } from './api.js'
import { generateDatabaseFiles } from './database.js'
import { generateEventsFiles } from './events.js'
import { generateIamFiles } from './iam.js'
import { generateWorkersFiles } from './workers.js'
import { generateWorkspaceFiles } from './workspace.js'

/** Every generator `create` hands the WhatsApp answer to, for one answer. */
function generate(whatsApp: boolean) {
  const features = whatsApp
    ? featuresOf({
        phone_code: 'before',
      })
    : DEFAULT_FEATURES

  return {
    api: generateApiFiles({
      audiences: [
        'console',
      ],
      baseLocale: 'en',
      dependencies: {},
      devDependencies: {},
      features,
      instance: 54_321,
      locales: [
        'en',
      ],
      name: 'api',
      project: 'acme',
      scope: '@acme',
    }),
    database: generateDatabaseFiles({
      baseLocale: 'en',
      databaseName: 'acme',
      dependencies: {},
      devDependencies: {},
      features,
      project: 'acme',
      scope: '@acme',
    }),
    events: generateEventsFiles({
      dependencies: {},
      devDependencies: {},
      features,
      project: 'acme',
      scope: '@acme',
    }),
    iam: generateIamFiles({
      dependencies: {},
      devDependencies: {},
      features,
      scope: '@acme',
    }),
    workers: generateWorkersFiles({
      baseLocale: 'en',
      dependencies: {},
      devDependencies: {},
      features,
      instance: 48213,
      locales: [
        'en',
      ],
      project: 'acme',
      scope: '@acme',
    }),
    workspace: generateWorkspaceFiles({
      accessSecret: 'secret',
      apiName: 'api',
      authAppUrl: 'http://auth.acme.localhost:1356',
      devDependencies: {},
      features,
      instance: 48213,
      origins: [],
      project: 'acme',
    }),
  }
}

describe('create without WhatsApp (the default)', () => {
  const generated = generate(false)

  it('sends e-mail only', () => {
    expect(generated.iam['src/notifications/code.topic.ts']).not.toContain(
      'whatsapp',
    )
    expect(
      Object.values(generated)
        .flatMap((files) => Object.entries(files))
        .filter(([, source]) => /WhatsApp|WHATSAPP_/u.test(source))
        .map(([path]) => path),
    ).toEqual([])
  })

  it('writes no WhatsApp file and keeps the OTP on e-mail', () => {
    const paths = Object.values(generated).flatMap((files) =>
      Object.keys(files),
    )

    expect(paths.filter((path) => /whatsapp/iu.test(path))).toEqual([])
    expect(generated.database['src/schema/iam.enums.ts'] ?? '').not.toContain(
      "'whatsapp'",
    )
  })
})

describe('create with a phone proved by code', () => {
  const generated = generate(true)

  it('declares the OTP channel and sends the code by WhatsApp', () => {
    const enums = Object.entries(generated.database).find(([, source]) =>
      source.includes('export const OTP_CHANNELS'),
    )?.[1]
    const useCase =
      generated.iam['src/use-cases/otp/create-otp/create-otp.use-case.ts'] ?? ''

    expect(enums).toContain("  'email',\n  'whatsapp',\n] as const")
    expect(useCase).toContain('this.notificationService.send(codeTopic, {')
    expect(useCase).toContain('phone')
  })

  it('ships the authentication template and its channel in the topic', () => {
    expect(
      generated.iam['src/notifications/whatsapp/code.whatsapp.ts'],
    ).toContain('defineWhatsAppAuthentication<{')
    expect(
      generated.iam['src/notifications/whatsapp/code.whatsapp.test.ts'],
    ).toContain('createNotificationsTestingModule')
    expect(generated.iam['src/notifications/code.topic.ts']).toContain(
      'whatsapp: {',
    )
  })

  it('leaves the API asking only: no Meta key, no webhook', () => {
    expect(apiModulesOf(generated.api)).not.toContain('WhatsApp')
    expect(generated.api['src/config/config.schema.ts']).not.toMatch(
      /WHATSAPP_|META_/u,
    )
  })

  it('sends it from the one notification handler, with Meta’s keys in the worker', () => {
    const module =
      generated.workers['src/notifications/notifications.module.ts'] ?? ''
    const config = generated.workers['src/config/config.schema.ts'] ?? ''

    expect(module).toContain("delivery: config.get('WHATSAPP_DELIVERY'),")

    for (const name of [
      'WHATSAPP_ACCESS_TOKEN',
      'WHATSAPP_DELIVERY',
      'WHATSAPP_PHONE_NUMBER_ID',
      'WHATSAPP_OTP_TEMPLATE_NAME',
      'WHATSAPP_OTP_TEMPLATE_LANGUAGES',
    ]) {
      expect(config).toContain(`'${name}',`)
    }

    expect(generated.workers['README.md']).toContain('WHATSAPP_DELIVERY=meta')
  })

  it('lists the channel in .env.example, local by default', () => {
    const env = generated.workspace['.env.example'] ?? ''

    expect(env).toContain('WHATSAPP_DELIVERY=local')

    for (const name of [
      'WHATSAPP_PHONE_NUMBER_ID',
      'WHATSAPP_ACCESS_TOKEN',
      'WHATSAPP_OTP_TEMPLATE_NAME',
      'WHATSAPP_OTP_TEMPLATE_LANGUAGES',
    ]) {
      expect(env).toContain(`# ${name}=REPLACE`)
    }
  })
})
