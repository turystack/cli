import { describe, expect, it } from 'vitest'

import { DEFAULT_FEATURES, featuresOf } from '../questions/features.js'
import { generateWorkersFiles } from './workers.js'
import { generateWorkspaceFiles } from './workspace.js'

const SMTP = featuresOf({
  email_provider: 'smtp',
})

function workers(features: typeof DEFAULT_FEATURES) {
  return generateWorkersFiles({
    baseLocale: 'en',
    dependencies: {},
    devDependencies: {},
    features,
    instance: 54_321,
    locales: [
      'en',
    ],
    project: 'acme',
    scope: '@acme',
  })
}

function workspace(features: typeof DEFAULT_FEATURES) {
  return generateWorkspaceFiles({
    accessSecret: 'secret',
    apiName: 'api',
    authAppUrl: 'http://auth.acme.localhost:1356',
    devDependencies: {},
    features,
    instance: 54_321,
    origins: [],
    project: 'acme',
  })
}

describe('the e-mail provider', () => {
  it('smtp: the workers read SMTP_URL and send through it, through SES only without one', () => {
    const files = workers(SMTP)
    const notifications =
      files['src/notifications/notifications.module.ts'] ?? ''

    expect(files['src/config/config.schema.ts']).toContain("'SMTP_URL'")
    expect(files['src/config/config.schema.ts']).not.toContain('SES_')
    expect(notifications).toContain("transport: config.get('SMTP_URL')\n")
    expect(notifications).toContain("url: config.get('SMTP_URL'),")
    expect(notifications).not.toContain('configurationSetName')
  })

  it('smtp: on the local AWS no e-mail leaves for the server', () => {
    expect(workers(SMTP)['docker.env']).toMatch(/^SMTP_URL=$/mu)
  })

  it('smtp: .env.example names the two values', () => {
    const example = workspace(SMTP)['.env.example'] ?? ''

    expect(example).toContain('# EMAIL_FROM=REPLACE')
    expect(example).toContain('# SMTP_URL=smtps://')
  })

  it('ses: nothing of SMTP is written', () => {
    const files = {
      ...workers(DEFAULT_FEATURES),
      ...workspace(DEFAULT_FEATURES),
    }

    expect(files['src/config/config.schema.ts']).toContain(
      "'SES_CONFIGURATION_SET'",
    )
    expect(files['src/notifications/notifications.module.ts']).toContain(
      "configurationSetName: config.get('SES_CONFIGURATION_SET')",
    )
    expect(
      Object.entries(files).filter(([, source]) => /smtp/iu.test(source)),
    ).toEqual([])
  })
})
