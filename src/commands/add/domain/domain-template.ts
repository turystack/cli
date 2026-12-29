import { renderBiomeConfig } from '../../../workspace/biome.js'
import type { GeneratedFiles } from '../../../workspace/fs.js'
import { sampleId } from '../../../workspace/id-prefix.js'
import { camelCase, pascalCase, titleCase } from '../../../workspace/names.js'
import {
  renderPackageBuildTsconfig,
  renderPackageTsconfig,
} from '../../create/templates/tsconfig.js'
import type { AddDomainOptions } from './types.js'

// turystack-proof:pattern-data — this file emits a package as source text, so
// the code it contains is data, not this project's own.

export type DomainTemplateContext = {
  dependencies: Record<string, string>
  devDependencies: Record<string, string>
  options: AddDomainOptions
  /** The npm scope this repository's own packages live under. */
  scope: string
}

function sorted(record: Record<string, string>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(record).sort(([left], [right]) => left.localeCompare(right)),
  )
}

export function generateDomainFiles(
  context: DomainTemplateContext,
): GeneratedFiles {
  const { entity, idPrefix, name } = context.options
  const scope = context.scope
  const camel = camelCase(name)
  const pascal = pascalCase(name)
  // The catalogue's prefix is a wire value, snake_case like every code
  // (`createExceptions` refuses anything else): `order-item` is `order_item`.
  const prefix = name.replaceAll('-', '_')
  // The first aggregate is named by whoever adds the domain, never after the
  // domain itself: `billing` holds a subscription, not a `billing.billing`.
  const entityCamel = camelCase(entity)
  const entityPascal = pascalCase(entity)
  const entitySnake = entity.replaceAll('-', '_')
  const entityLabel = titleCase(entity).toLowerCase()
  // Every aggregate has its own folder, one aggregate included (PRJ-4).
  const folder = `entities/${entity}`

  return {
    // The backend config, as iam's: it keeps an entity schema's fields in the
    // order the model writes them (SCH-8), and the plugins its gates cite.
    'biome.jsonc': renderBiomeConfig({
      kind: 'backend',
      nested: true,
      scope,
    }),
    'package.json': `${JSON.stringify(
      {
        dependencies: sorted(context.dependencies),
        devDependencies: sorted(context.devDependencies),
        exports: {
          '.': {
            default: './dist/index.js',
            import: './dist/index.js',
            types: './dist/index.d.ts',
          },
        },
        main: './dist/index.js',
        name: `${scope}/${name}`,
        private: true,
        scripts: {
          // Node cannot resolve the `@/` that `tsc` leaves in the JavaScript,
          // and the API imports this package by its `dist`.
          alias: 'tsc-alias -p tsconfig.build.json',
          build:
            'tsc -b tsconfig.build.json && tsc-alias -p tsconfig.build.json',
          test: 'vitest run',
          'test:coverage': 'vitest run --coverage',
          typecheck: 'tsc --noEmit',
        },
        type: 'module',
        types: './dist/index.d.ts',
        version: '0.0.0',
      },
      null,
      2,
    )}\n`,
    'README.md': `# ${scope}/${name}

The ${titleCase(name)} domain.

## Anatomy

\`\`\`text
src/
├── entities/
│   └── ${entity}/              one folder per aggregate, the first one included
│       ├── ${entity}.schema.ts     the entity's schema: the row, its closed sets, its Identity
│       ├── ${entity}.types.ts      types derived from the schema, and the query a list reads
│       ├── ${entity}.entity.ts     the invariants that must hold
│       ├── ${entity}.mock.ts       the fixture the tests build from
│       └── index.ts               the way in, from any other folder
├── database.tables.ts       each table's entity and soft delete, registered once
├── support/
│   └── ${name}.exceptions.ts   the codes this domain publishes
├── use-cases/
│   └── <context>/
│       └── <operation>/
│           ├── <operation>.use-case.ts
│           ├── <operation>.types.ts
│           ├── <operation>.use-case.test.ts
│           └── index.ts
└── index.ts                 the public surface
\`\`\`

Every aggregate is the same five files in its own folder under \`entities/\` —
schema, types, entity, mock, barrel — the first one included, and a sixth,
\`<entity>.constants.ts\`, once a rule of it reads a constant. A second
aggregate is a second folder beside \`${entity}/\`; nothing moves.

Only the edges have a schema, and the entity's is one of them: the
\`<entity>.schema.ts\` files are the only ones here that declare one. The
requests and responses that cross the wire live in the API, in the
\`.controller.contract.ts\` beside each controller, picked from them with
\`.pick()\`; this package imports nothing from the API. A use case takes a
plain type.

The order is the dependency order: schema → entity → table registration →
use-case. There is no repository layer: a use case injects the tables it touches
with \`@InjectRepository('<table>')\`, typed \`Repository<'<table>'>\`, and the
library hydrates the entity, hides soft-deleted rows and throws the not-found it
is handed. Register the tables in \`database.tables.ts\` with
\`defineDatabaseTables\` and the \`DatabaseTableRegistry\` augmentation, then
spread them into \`DatabaseModule.register(options, { tables })\` in the app.

## An action that needs another domain

It is a flow of \`domains/~orchestration\`, which calls the operations of both
and passes each fact in the input of the next; this package never runs another
domain's operation nor reaches its tables. \`turystack add flow
<context>/<operation> --calls <domain>/<operation>,…\` writes it. What this
package may take from another domain is an entity schema or a type.
`,
    'src/index.ts': `export { ${entityCamel}Schema } from '@/${folder}/index.js'
export type { ${entityPascal}ListQuery } from '@/${folder}/index.js'
export type { ${pascal}ExceptionCode } from '@/support/${name}.exceptions.js'
export { ${camel}Exceptions } from '@/support/${name}.exceptions.js'
`,
    // The first aggregate, in its own folder like every other (PRJ-4). Its
    // schema is the entity's, written in the Design; the API's route
    // contracts pick from it (PRJ-6).
    [`src/${folder}/${entity}.schema.ts`]: `import { z } from 'zod'

import { PrefixedIdSchema } from '@turystack/fields'

/**
 * One ${entityLabel}: the row its table holds. Each column the model names is
 * added here. Its id is the table's \`schema.id('${idPrefix}')\`, generated by the
 * repository on insert.
 */
export const ${entityCamel}Schema = z.object({
  ${entitySnake}_id: PrefixedIdSchema('${idPrefix}').meta({
    description: '${titleCase(entity)} id',
    example: '${sampleId(idPrefix)}',
  }),
  created_at: z.date().meta({
    description: 'When it was created',
    example: '2026-09-07T09:41:33.000Z',
  }),
})
`,
    [`src/${folder}/${entity}.types.ts`]: `import type { Pagination, Sort } from '@turystack/query-dsl'

/** The query a list of ${entityLabel} records reads, typed by query-dsl over the entity. */
export type ${entityPascal}ListQuery = {
  pagination: Pagination
  sort: Sort<'created_at'>
}
`,
    [`src/${folder}/${entity}.entity.ts`]: `import type { z } from 'zod'

import { Entity, TrackedEntity } from '@turystack/entity'

import type { ${entityCamel}Schema } from '@/${folder}/${entity}.schema.js'

type Row = z.infer<typeof ${entityCamel}Schema>

@Entity('${prefix}.${entitySnake}')
export class ${entityPascal} extends TrackedEntity {
  readonly ${entitySnake}_id: string
  readonly created_at: Date

  constructor(record: Row) {
    super()
    this.${entitySnake}_id = record.${entitySnake}_id
    this.created_at = record.created_at
  }
}
`,
    [`src/${folder}/${entity}.mock.ts`]: `import type { z } from 'zod'

import { generateId } from '@turystack/fields/id'

import { ${entityPascal} } from '@/${folder}/${entity}.entity.js'
import type { ${entityCamel}Schema } from '@/${folder}/${entity}.schema.js'

type Row = z.infer<typeof ${entityCamel}Schema>

export function mock${entityPascal}(overrides: Partial<Row> = {}): ${entityPascal} {
  return new ${entityPascal}({
    created_at: new Date('2026-09-07T09:41:33.000Z'),
    ${entitySnake}_id: generateId('${idPrefix}'),
    ...overrides,
  })
}
`,
    [`src/${folder}/index.ts`]: `export { ${entityPascal} } from '@/${folder}/${entity}.entity.js'
export { mock${entityPascal} } from '@/${folder}/${entity}.mock.js'
export { ${entityCamel}Schema } from '@/${folder}/${entity}.schema.js'
export type { ${entityPascal}ListQuery } from '@/${folder}/${entity}.types.js'
`,
    // The package is born with a test: the root `pnpm test` runs every package,
    // and `backend` has no `passWithNoTests`.
    [`src/${folder}/${entity}.entity.test.ts`]: `import { describe, expect, it } from 'vitest'

import { mock${entityPascal} } from '@/${folder}/${entity}.mock.js'
import { ${entityCamel}Schema } from '@/${folder}/${entity}.schema.js'

describe('${entityPascal}', () => {
  it('is built from a row its schema accepts', () => {
    const ${entityCamel} = mock${entityPascal}()

    expect(${entityCamel}Schema.parse({ ...${entityCamel} })).toEqual({ ...${entityCamel} })
  })
})
`,
    [`src/support/${name}.exceptions.ts`]: `import {
  createExceptions,
  type InferCreateExceptions,
} from '@turystack/exceptions'

export const ${camel}Exceptions = createExceptions((exceptions) =>
  exceptions.module('${prefix}', {
    notFound: [],
  }),
)

/** Every code of the catalogue: one module, so \`InferCreateExceptions\`. */
export type ${pascal}ExceptionCode = InferCreateExceptions<typeof ${camel}Exceptions>
`,
    'tsconfig.build.json': renderPackageBuildTsconfig([]),
    'tsconfig.json': renderPackageTsconfig(),
    // \`@/\` is how every import inside the package is written (tsconfig
    // \`paths\`); Vitest does not read \`paths\`, so it is told here, as in iam.
    'vitest.config.ts': `import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { backend } from '@turystack/backend-config/vitest'

const root = path.dirname(fileURLToPath(import.meta.url))

export default backend({
  alias: {
    '@': path.resolve(root, 'src'),
  },
  include: [
    'src/**/*.test.ts',
  ],
})
`,
  }
}
