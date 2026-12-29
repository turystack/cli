import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import { databaseSchemaOf } from '../../../workspace/database-schema.js'
import {
  DEFAULT_FEATURES,
  type Features,
  featuresOf,
} from '../questions/features.js'
import type { Answers } from '../questions/types.js'
import { generateBlueprintFiles } from './blueprint.js'
import { resolveTree } from './conditions.js'
import { generateDatabaseFiles, iamTablesOf } from './database.js'

const TENANCIES = [
  'users',
  'organizations',
  'workspaces',
] as const

/** What turns a page, a row or a link on and off, asked of each tenancy. */
const VARIANTS: Record<string, Partial<Answers>> = {
  'by the team': {
    audit: 'yes',
    customer_entry: 'team',
    organization_entry: 'invite',
  },
  'by the team, by phone': {
    contact: 'phone',
    customer_entry: 'both',
    invite_channels: [
      'whatsapp',
      'link',
    ],
    phone_code: 'before',
    sign_in: [
      'phone_code',
      'google',
    ],
  },
  'default answers': {},
  'every contact, provider and channel': {
    audit: 'yes',
    channels: [
      'email',
      'in_app',
      'realtime',
      'whatsapp',
    ],
    contact: 'both',
    content_inputs: 'yes',
    content_translation: 'yes',
    customer_entry: 'both',
    email_code: 'later',
    invite_channels: [
      'email',
      'whatsapp',
      'link',
    ],
    locales: [
      'en',
      'pt-br',
    ],
    phone_code: 'before',
    recovery: 'both',
    sign_in: [
      'password',
      'email_code',
      'phone_code',
      'apple',
      'google',
      'facebook',
      'microsoft',
    ],
  },
  'password alone': {
    audit: 'no',
    channels: [],
    email_code: 'later',
    sign_in: [
      'password',
    ],
  },
  'provider alone': {
    audit: 'no',
    channels: [
      'realtime',
    ],
    sign_in: [
      'microsoft',
    ],
  },
}

const FORMS = TENANCIES.flatMap((tenancy) =>
  Object.entries(VARIANTS).map(([variant, answers]) => ({
    features: featuresOf({
      ...answers,
      tenancy,
    }),
    form: `${tenancy}, ${variant}`,
  })),
)

function blueprintOf(features: Features): Record<string, string> {
  return generateBlueprintFiles({
    apiUrl: 'http://localhost:3000',
    blueprintPassword: 'codigo-42',
    devDependencies: {},
    features,
    project: 'agenda-facil',
    sessionSecret: 'segredo-de-teste-com-mais-de-32-caracteres-0123',
  })
}

function isIamPage(name: string): boolean {
  return /^content\/(?:domains|data-modelling)\/iam\/.+\.mdx$/u.test(name)
}

function pagesOf(files: Record<string, string>): [
  string,
  string,
][] {
  return Object.entries(files).filter(
    ([name]) => name.startsWith('content/') && name.endsWith('.mdx'),
  )
}

/** The pages of a folder, by file name. */
function namesIn(files: Record<string, string>, folder: string): string[] {
  return Object.keys(files)
    .filter((name) => name.startsWith(`${folder}/`) && name.endsWith('.mdx'))
    .map((name) => name.slice(folder.length + 1, -'.mdx'.length))
    .sort()
}

function menuOf(files: Record<string, string>, folder: string): string[] {
  return [
    ...(files[`${folder}/_meta.ts`] ?? '').matchAll(
      /^ {2}'?([\w-]+)'?: '[^']+',$/gmu,
    ),
  ]
    .map((match) => match[1] ?? '')
    .sort()
}

type Column = {
  name: string
  nullable: boolean
  type: string
}

/** The columns each table declares, read out of the generated schema. */
function columnsOf(features: Features): Map<string, Column[]> {
  // `writtenAt(schema)` is the timestamp every table repeats.
  const schema = databaseSchemaOf(
    generateDatabaseFiles({
      baseLocale: 'en',
      databaseName: 'agenda',
      dependencies: {},
      devDependencies: {},
      features,
      project: 'agenda-facil',
      scope: '@agenda-facil',
    }),
  ).replaceAll(
    'writtenAt(schema)',
    'schema.timestamp({ withTimezone: true }).notNull()',
  )
  const tables = new Map<string, Column[]>()

  for (const [, table, body] of schema.matchAll(
    /^ {2}(iam_\w+): schema\.table\(\n {4}\{\n([\s\S]*?)\n {4}\},$/gmu,
  )) {
    const columns = [
      ...(body ?? '').matchAll(/^ {6}(\w+): schema\s*\.(\w+)\((.*)$/gmu),
    ].map(([, name, kind, rest]) => ({
      name: name ?? '',
      nullable: kind !== 'id' && !rest?.includes('.notNull()'),
      type:
        {
          boolean: 'boolean',
          i18nText: 'jsonb',
          integer: 'integer',
          timestamp: 'timestamptz',
        }[kind ?? ''] ?? 'text',
    }))

    tables.set(table ?? '', columns)
  }

  return tables
}

/** The rows of the Colunas table of a page. */
function documentedColumns(page: string): Column[] {
  return [
    ...page.matchAll(
      /^\| `([\w<>]+)` \| `(\w+)`( gerada| → `iam_\w+`)? \| (sim|não) \|/gmu,
    ),
  ].map((match) => ({
    name: match[1] ?? '',
    nullable: match[4] === 'sim',
    type: match[2] ?? '',
  }))
}

/** What `i18nText` adds beside its column. */
function isTranslationColumn(name: string): boolean {
  return /^(?:i18n_revision|(?:name|description)_(?:source_locale|reference|<idioma>))$/u.test(
    name,
  )
}

/** The error codes the domain declares, resolved for the project. */
function errorCodesOf(features: Features): Set<string> {
  const folder = features.has('company') ? 'iam' : 'iam-users'
  const source = readFileSync(
    new URL(
      `../../../../templates/${folder}/src/support/iam.exceptions.ts`,
      import.meta.url,
    ),
    'utf8',
  )
  const resolved =
    resolveTree(
      {
        'iam.exceptions.ts': source,
      },
      features,
    )['iam.exceptions.ts'] ?? ''

  return new Set(
    [
      ...resolved.matchAll(/^ {6}'([a-z_]+)',$/gmu),
    ].map((match) => `iam.${match[1]}`),
  )
}

describe.each(FORMS)('the IAM pages: $form', ({ features }) => {
  const files = blueprintOf(features)
  const iam = pagesOf(files).filter(([name]) => isIamPage(name))
  const company = features.has('company')

  it('ships one page for each table, entity and flow the project has, and no other', () => {
    const when = (feature: string, page: string) =>
      (features as ReadonlySet<string>).has(feature)
        ? [
            page,
          ]
        : []

    expect(namesIn(files, 'content/data-modelling/iam')).toEqual(
      iamTablesOf(features)
        .map((table) => table.replace(/^iam_/u, ''))
        .sort(),
    )
    expect(namesIn(files, 'content/domains/iam')).toEqual(
      [
        'account-deletion',
        'account-notices',
        'index',
        'invitation',
        'invitation-acceptance',
        'role',
        'session',
        'sign-in',
        'user',
        company ? 'membership' : 'user_role',
        ...when('company', 'organization'),
        ...when('sign_in_password', 'password'),
        ...when('sign_in_social', 'user_social_identity'),
        ...when('sign_up_form', 'sign-up'),
        ...when('workspaces', 'workspace'),
      ].sort(),
    )
  })

  it('lists in the menu exactly the pages it ships', () => {
    expect(menuOf(files, 'content/domains/iam')).toEqual(
      namesIn(files, 'content/domains/iam'),
    )
    expect(menuOf(files, 'content/data-modelling/iam')).toEqual(
      namesIn(files, 'content/data-modelling/iam'),
    )
  })

  it('links only to pages that exist', () => {
    const broken = pagesOf(files).flatMap(([name, contents]) =>
      [
        ...contents.matchAll(/\]\((\/[^)#\s]*)/gu),
      ]
        .map((match) => match[1] ?? '')
        .filter(
          (link) =>
            files[`content${link}.mdx`] === undefined &&
            files[`content${link}/index.mdx`] === undefined,
        )
        .map((link) => `${name}: ${link}`),
    )

    expect(broken).toEqual([])
  })

  it('leaves no mark, token or placeholder in a page that is ready', () => {
    const unfinished = [
      ...iam,
      [
        'content/data-modelling/erd.mdx',
        files['content/data-modelling/erd.mdx'] ?? '',
      ],
      [
        'content/data-modelling/index.mdx',
        files['content/data-modelling/index.mdx'] ?? '',
      ],
    ]
      .filter(([, contents]) =>
        /turystack:|preencher|__[A-Z_]+__/u.test(contents ?? ''),
      )
      .map(([name]) => name)

    expect(unfinished).toEqual([])
  })

  it('documents every column of every table, with its type and whether it may be null', () => {
    for (const [table, columns] of columnsOf(features)) {
      const page =
        files[
          `content/data-modelling/iam/${table.replace(/^iam_/u, '')}.mdx`
        ] ?? ''
      const documented = documentedColumns(page)

      expect(columns.length, table).toBeGreaterThan(3)
      expect(
        documented.filter(({ name }) => !isTranslationColumn(name)),
        table,
      ).toEqual(columns)
      expect(documented.some(({ name }) => isTranslationColumn(name))).toBe(
        table === 'iam_role' && features.has('localized_content'),
      )

      const example = JSON.parse(
        /## Exemplo\n\n```json\n([\s\S]*?)\n```/u.exec(page)?.[1] ?? '{}',
      ) as Record<string, unknown>
      // One generated column per language: the example leaves them out.
      const expected = documented
        .map(({ name }) => name)
        .filter((name) => !name.includes('<'))

      expect(Object.keys(example), table).toEqual(expected)
    }
  })

  it('draws every table of the domain in the diagram', () => {
    const diagram = files['content/data-modelling/erd.mdx'] ?? ''
    const drawn = new Set(
      [
        ...diagram.matchAll(/\biam_\w+/gu),
      ].map((match) => match[0]),
    )

    expect(
      [
        ...drawn,
      ].sort(),
    ).toEqual(
      [
        ...iamTablesOf(features),
      ].sort(),
    )
    expect(diagram.includes('## Audit')).toBe(features.has('audit'))
  })

  it('names only the error codes the domain declares', () => {
    const codes = errorCodesOf(features)
    const named = iam.flatMap(([name, contents]) =>
      [
        ...contents.matchAll(/^\| (?!Evento).*\| `(iam\.[a-z_]+)` \|$/gmu),
        ...contents.matchAll(/(?:então|; .*,) `(iam\.[a-z_]+)`/gu),
      ].map((match) => ({
        code: match[1] ?? '',
        name,
      })),
    )

    expect(codes.size).toBeGreaterThan(10)
    expect(named.length).toBeGreaterThan(10)
    expect(named.filter(({ code }) => !codes.has(code))).toEqual([])
  })

  it('declares each rule and criterion once, and cites only declared ones', () => {
    const declared = iam.flatMap(([, contents]) => [
      ...[
        ...contents.matchAll(/^\| `(IAM-\d+)` \|/gmu),
      ].map((match) => match[1] ?? ''),
      ...[
        ...contents.matchAll(/^- `(IAM-AC-\d+)` — /gmu),
      ].map((match) => match[1] ?? ''),
    ])
    const cited = iam.flatMap(([name, contents]) =>
      [
        ...contents.matchAll(/`(IAM-(?:AC-)?\d+)`/gu),
      ].map((match) => `${name} ${match[1]}`),
    )

    expect(declared.toSorted()).toEqual(
      [
        ...new Set(declared),
      ].toSorted(),
    )
    expect(
      cited.filter((entry) => !declared.includes(entry.split(' ')[1] ?? '')),
    ).toEqual([])
  })

  it('writes examples that are JSON', () => {
    for (const [name, contents] of iam) {
      for (const [, block] of contents.matchAll(
        /```json[^\n]*\n([\s\S]*?)```/gu,
      )) {
        expect(() => JSON.parse(block ?? ''), `${name}\n${block}`).not.toThrow()
      }
    }
  })

  it('leaves no table empty and no heading alone', () => {
    const hollow = iam.flatMap(([name, contents]) =>
      [
        /\|---\|\n(?!\|)/u,
        /\n#{2,3} [^\n]+\n+(?=#{2} )/u,
        /\n#{2,3} [^\n]+\n*$/u,
        /<summary>Detalhes<\/summary>\s*<\/details>/u,
        /\n[^|\n][^\n]*\n\|/u,
        // What a switched-off option leaves behind when its blank lines stay.
        /\n{3,}/u,
      ]
        .filter((pattern) => pattern.test(contents))
        .map((pattern) => `${name}: ${pattern}`),
    )

    expect(hollow).toEqual([])
  })

  it('says nothing of what the project was not born with', () => {
    const text = iam.map(([, contents]) => contents).join('\n')
    const absent: [
      string,
      RegExp,
    ][] = [
      [
        'company',
        /organiza[cç]|iam_organization|iam_membership|`console`|`owner`/iu,
      ],
      [
        'workspaces',
        /workspace|\blocal\b|\blocais\b/iu,
      ],
      [
        'sign_in_social',
        /provedor|social_identity|desvincular/iu,
      ],
      [
        'sign_in_password',
        /\bsenhas?\b|password/iu,
      ],
      [
        'phone',
        /telefone|"phone"|iam\.phone/iu,
      ],
      [
        'email',
        /"email"|"identifier": "ana@|iam\.email|iam\.user_email/iu,
      ],
      [
        'invite_link',
        /invitation_verified|contact_unproved/u,
      ],
      [
        'company_invite_only',
        /primeiro dono/u,
      ],
      [
        'audit',
        /operation-coverage|\(\/domains\/audit\)|audit_event/u,
      ],
    ]
    const leftovers = absent
      .filter(([feature]) => !(features as ReadonlySet<string>).has(feature))
      .flatMap(([feature, pattern]) => {
        const found = pattern.exec(text)

        return found
          ? [
              `${feature}: ${text.slice(Math.max(0, found.index - 60), found.index + 40)}`,
            ]
          : []
      })

    expect(leftovers).toEqual([])
  })

  /** DOC-18 and DOC-19: what a reader takes in at a glance. */
  it('keeps every page short: six words a description, 140 characters a paragraph, 90 a cell', () => {
    const visible = (text: string) =>
      text
        .replace(/<details>[\s\S]*?<\/details>/gu, '')
        .replace(/\[([^\]]*)\]\([^)]*\)/gu, '$1')
        .replace(/[`*]/gu, '')
        .trim()
    const long = iam.flatMap(([name, contents]) => {
      const description = /^description: (.*)$/mu.exec(contents)?.[1] ?? ''
      const body = contents
        .replace(/^---\n[\s\S]*?\n---/u, '')
        .replace(/```[\s\S]*?```/gu, '')
        .replace(/<Mermaid[\s\S]*?`\} \/>/gu, '')
        .replace(/<\/?details>|<summary>.*<\/summary>/gu, '')
      const cells = body
        .split('\n')
        .filter((line) => line.startsWith('|'))
        .flatMap((line) => line.slice(1, -1).split(' | '))
        .filter((cell) => visible(cell).length > 90)
      const paragraphs = body
        .split(/\n\s*\n|\n(?=(?:\d+\.|-) )/u)
        .map((paragraph) => visible(paragraph.replaceAll('\n', ' ')))
        .filter(
          (paragraph) => !/^[|#]/u.test(paragraph) && paragraph.length > 140,
        )

      return [
        ...cells,
        ...paragraphs,
        ...(description === '' || description.split(' ').length > 6
          ? [
              `description "${description}"`,
            ]
          : []),
      ].map((text) => `${name}: ${text}`)
    })

    expect(long).toEqual([])
  })
})

describe('the IAM pages of any project', () => {
  /** DOC-20: the docs say what the product does, never where it is on a screen. */
  it('describes no screen', () => {
    const screens = pagesOf(blueprintOf(DEFAULT_FEATURES))
      .filter(([name]) => isIamPage(name))
      .filter(([, contents]) =>
        /\b(?:telas?|bot(?:ão|ões)|modal|aba|menu|clica[r]?)\b/iu.test(
          contents,
        ),
      )
      .map(([name]) => name)

    expect(screens).toEqual([])
  })
})
