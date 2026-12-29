import { describe, expect, it } from 'vitest'

import type { GeneratedFiles } from '../../workspace/fs.js'
import { featuresOf } from './questions/features.js'
import type { Answers } from './questions/types.js'
import { generateIamFiles } from './templates/iam.js'

const NAMED = /^(import|export) (?:type )?\{([^}]*)\} from '@\/([^']+)\.js'/gmu
const DECLARED =
  /^export (?:abstract |async |declare )*(?:class|const|enum|function|interface|type) (\w+)/gmu

/** The names inside the braces: as the other module calls them, or as this one publishes them. */
function namesOf(list: string, side: 'read' | 'published'): string[] {
  return list
    .replace(/\/\/.*$/gmu, '')
    .split(',')
    .map((entry) => entry.trim().replace(/^type /u, ''))
    .filter((entry) => entry !== '')
    .map((entry) => {
      const [name = '', alias = name] = entry.split(' as ')

      return side === 'read' ? name : alias
    })
}

function publishedBy(source: string): Set<string> {
  return new Set([
    ...[
      ...source.matchAll(DECLARED),
    ].map((match) => match[1] ?? ''),
    ...[
      ...source.matchAll(/^export (?:type )?\{([^}]*)\}/gmu),
    ].flatMap((match) => namesOf(match[1] ?? '', 'published')),
  ])
}

/** `<file>: <name> of <module>`, for every name a module does not publish. */
function missingNames(files: GeneratedFiles): string[] {
  return Object.entries(files)
    .filter(([path]) => /\.tsx?$/u.test(path))
    .flatMap(([path, source]) =>
      [
        ...source.matchAll(NAMED),
      ].flatMap(([, , list = '', module = '']) => {
        const target =
          files[`src/${module}.ts`] ?? files[`src/${module}.tsx`] ?? ''
        const published = publishedBy(target)

        return namesOf(list, 'read')
          .filter((name) => !published.has(name))
          .map((name) => `${path}: ${name} of ${module}`)
      }),
    )
}

const PROJECTS: readonly [
  string,
  Partial<Answers>,
][] = (
  [
    'organizations',
    'users',
    'workspaces',
  ] as const
).flatMap(
  (
    tenancy,
  ): [
    string,
    Partial<Answers>,
  ][] => [
    [
      `${tenancy}, as recommended`,
      {
        tenancy,
      },
    ],
    [
      `${tenancy}, by a social account and a link`,
      {
        invite_channels: [
          'link',
        ],
        sign_in: [
          'google',
        ],
        tenancy,
      },
    ],
    [
      `${tenancy}, by phone`,
      {
        contact: 'phone',
        invite_channels: [
          'whatsapp',
        ],
        tenancy,
      },
    ],
  ],
)

describe('the modules of the generated iam domain', () => {
  it.each(PROJECTS)(
    'publish every name another one reads: %s',
    (_, answers) => {
      const files = generateIamFiles({
        dependencies: {},
        devDependencies: {},
        features: featuresOf(answers),
        scope: '@acme',
      })

      expect(missingNames(files)).toEqual([])
    },
  )

  it('name the one that is not published', () => {
    expect(
      missingNames({
        'src/index.ts': "export type { OrderUseCaseInput } from '@/order.js'",
        'src/order.ts': 'export type OrderInput = string',
      }),
    ).toEqual([
      'src/index.ts: OrderUseCaseInput of order',
    ])
  })
})
