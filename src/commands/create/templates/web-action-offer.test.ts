import { describe, expect, it } from 'vitest'

import type { GeneratedFiles } from '../../../workspace/fs.js'
import { featuresOf } from '../questions/features.js'
import type { Answers } from '../questions/types.js'
import { iamDomainSources } from './iam/sources.js'
import { generateWebTemplateFiles } from './web.js'

const PROJECTS: Partial<Answers>[] = [
  {
    tenancy: 'organizations',
  },
  {
    tenancy: 'workspaces',
  },
  {
    tenancy: 'users',
  },
]

/** The records each app shows with actions of their own. */
const RECORDS: Record<string, string[]> = {
  backoffice: [
    'invitation',
    'membership',
    'organization',
    'role',
    'user-role',
  ],
  console: [
    'invitation',
    'membership',
    'role',
    'workspace',
  ],
}

function snakeCaseOf(name: string): string {
  return name.replace(/[A-Z]/gu, (letter) => `_${letter.toLowerCase()}`)
}

/** The codes a method throws, itself or through the entity's other methods. */
function codesOf(source: string, method: string): string[] {
  const start = source.search(new RegExp(`^  ${method}\\(`, 'mu'))
  const body = source.slice(start, source.indexOf('\n  }\n', start))
  const own = [
    ...body.matchAll(/iamExceptions\.(\w+)\(/gu),
  ].map(([, name]) => `iam.${snakeCaseOf(name ?? '')}`)
  const called = [
    ...body.matchAll(/this\.(checkIf\w+)\(/gu),
  ].flatMap(([, name]) => codesOf(source, name ?? ''))

  return [
    ...own,
    ...called,
  ]
}

/** What the `can` of a record may answer: the guards its verdicts run. */
function verdictCodesOf(source: string): string[] {
  const start = source.indexOf('return verdicts({')
  const verdicts = source.slice(start, source.indexOf('})', start))

  return [
    ...verdicts.matchAll(/this\.(checkIf\w+)\(/gu),
  ].flatMap(([, method]) => codesOf(source, method ?? ''))
}

function listOf(source: string, name: string): string[] {
  const start = source.indexOf(`export const ${name}`)
  const list = source.slice(start, source.indexOf('])', start))

  return [
    ...list.matchAll(/'(iam\.\w+)'/gu),
  ].map(([, code]) => code ?? '')
}

describe.each(PROJECTS)(
  'the actions the state of a record rules out: $tenancy',
  (answers) => {
    const features = featuresOf(answers)
    const entities: GeneratedFiles = iamDomainSources('@acme', features, [
      'pt-br',
    ])
    const audiences = features.has('company')
      ? [
          'backoffice',
          'console',
        ]
      : [
          'backoffice',
        ]

    it.each(audiences)(
      'decides every refusal a record of %s answers, and no other',
      (audience) => {
        const files = generateWebTemplateFiles({
          audience,
          baseLocale: 'pt-br',
          features,
          kind: 'audience',
          project: 'acme',
          scope: '@acme',
        })
        const constants =
          files['src/support/action-offer/action-offer.constants.ts'] ?? ''
        const answered = (RECORDS[audience] ?? []).flatMap((record) =>
          verdictCodesOf(
            entities[`src/entities/${record}/${record}.entity.ts`] ?? '',
          ),
        )
        const decided = [
          ...listOf(constants, 'STATE_CODES'),
          ...listOf(constants, 'EXPLAINED_CODES'),
        ]

        expect(answered.length).toBeGreaterThan(5)
        expect(decided.sort()).toEqual(
          [
            ...new Set(answered),
          ].sort(),
        )
      },
    )

    it.each(audiences)(
      'hands every verdict of a menu of %s to the one list',
      (audience) => {
        const files = generateWebTemplateFiles({
          audience,
          baseLocale: 'pt-br',
          features,
          kind: 'audience',
          project: 'acme',
          scope: '@acme',
        })
        const menus = Object.entries(files).filter(
          ([path, source]) =>
            !path.endsWith('.test.tsx') &&
            source.includes('<ActionMenu') &&
            /\.can\.|verdict/u.test(source),
        )

        expect(menus.length).toBeGreaterThan(2)
        expect(
          menus
            .filter(
              ([, source]) => !source.includes('actions={offeredActions(['),
            )
            .map(([path]) => path),
        ).toEqual([])
      },
    )
  },
)
