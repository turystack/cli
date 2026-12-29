import { describe, expect, it } from 'vitest'

import { databaseSchemaOf } from '../../../workspace/database-schema.js'
import { type Features, featuresOf } from '../questions/features.js'
import { generateDatabaseFiles } from './database.js'
import { generateIamFiles } from './iam.js'
import { generateWorkersFiles } from './workers.js'
import { generateWorkspaceFiles } from './workspace.js'

const LOCALES = [
  'pt-br',
  'en',
  'de',
] as const

const TRANSLATED = featuresOf({
  content_translation: 'yes',
  locales: [
    ...LOCALES,
  ],
  translation_provider: 'openai',
})

const TYPED = featuresOf({
  content_inputs: 'yes',
  locales: [
    ...LOCALES,
  ],
})

const OFF = featuresOf({
  locales: [
    ...LOCALES,
  ],
})

const HANDLER = 'src/database-translation/translate-content.handler.ts'

function project(features: Features) {
  const context = {
    baseLocale: 'pt-br' as const,
    dependencies: {},
    devDependencies: {},
    features,
    instance: 54_321,
    locales: LOCALES,
    project: 'acme',
    scope: '@acme',
  }

  return {
    database: generateDatabaseFiles({
      ...context,
      databaseName: 'acme',
    }),
    iam: generateIamFiles(context),
    workers: generateWorkersFiles(context),
    workspace: generateWorkspaceFiles({
      accessSecret: 'secret',
      apiName: 'api',
      authAppUrl: 'http://auth.acme.localhost:1356',
      devDependencies: {},
      features,
      instance: 54_321,
      origins: [],
      project: 'acme',
    }),
  }
}

describe('the texts people write, translated by AI', () => {
  const { database, iam, workers, workspace } = project(TRANSLATED)

  it('keeps a role’s words per language, and opens an edit on what was written', () => {
    expect(databaseSchemaOf(database)).toContain('i18nText(')
    expect(iam['src/use-cases/role/get-role/get-role.use-case.ts']).toContain(
      'readReference(',
    )
    expect(iam['src/support/role-texts.ts']).toBeUndefined()
  })

  it('writes the worker, with the provider answered and no other', () => {
    expect(workers[HANDLER]).toBeDefined()
    expect(workers['src/config/config.schema.ts']).toContain("'OPENAI_API_KEY'")
    expect(workers['src/config/config.schema.ts']).not.toMatch(
      /ANTHROPIC|GEMINI/u,
    )
  })

  it('asks for little thinking only where the provider takes it', () => {
    const anthropic = project(
      featuresOf({
        content_translation: 'yes',
        locales: [
          ...LOCALES,
        ],
        translation_provider: 'anthropic',
      }),
    ).workers

    expect(anthropic[HANDLER]).toContain("effort: 'low'")
    expect(workers[HANDLER]).not.toContain('effort')
    expect(workers[HANDLER]).toContain("role: 'translator'")
  })

  it('translates with no AI on a developer machine', () => {
    expect(workspace['.env.example']).toContain('TRANSLATION_PROVIDER=local')
  })
})

describe('the texts people write, typed in each language', () => {
  const { database, iam, workers, workspace } = project(TYPED)

  it('writes every language by hand, with no worker and no AI', () => {
    expect(databaseSchemaOf(database)).toContain('i18nText(')
    expect(iam['src/support/role-texts.ts']).toBeDefined()
    expect(
      iam['src/use-cases/role/update-role/update-role.use-case.ts'],
    ).toContain('writeCuratedTexts(')
    expect(workers[HANDLER]).toBeUndefined()
    expect(workspace['.env.example']).not.toContain('TRANSLATION_')
  })
})

describe('the texts people write, in one language', () => {
  it('leaves nothing of the other two behind', () => {
    const files = Object.values(project(OFF)).flatMap((written) =>
      Object.entries(written),
    )

    expect(files.length).toBeGreaterThan(0)
    expect(
      files
        .filter(([path, source]) =>
          /i18nText|writeCuratedTexts|ContentTexts|CONTENT_LOCALES|TRANSLATION_|translate-content|readReference/u.test(
            `${path}\n${source}`,
          ),
        )
        .map(([path]) => path),
    ).toEqual([])
  })
})
