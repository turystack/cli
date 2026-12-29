import { describe, expect, it } from 'vitest'

import { generateDomainFiles } from './domain-template.js'

function generate(name: string, entity = 'line-item', idPrefix = 'lin') {
  return generateDomainFiles({
    dependencies: {},
    devDependencies: {},
    options: {
      entity,
      idPrefix,
      install: false,
      name,
      workingDirectory: '/workspace',
    },
    scope: '@acme',
  })
}

/** Every `import … from '<specifier>'` and `export … from '<specifier>'`. */
function importsOf(source: string) {
  return [
    ...source.matchAll(
      /(?:import|export)\s+(?:type\s+)?\{([^}]*)\}\s+from\s+'([^']+)'/g,
    ),
  ].map((match) => ({
    names: (match[1] ?? '')
      .split(',')
      .map((name) => name.replace(/^\s*type\s+/, '').trim())
      .filter(Boolean),
    specifier: match[2] ?? '',
  }))
}

/** The generated path an in-package specifier points at, or undefined for a package import. */
function resolveInPackage(from: string, specifier: string) {
  const aliased = specifier.startsWith('@/')

  if (aliased) {
    return `src/${specifier.slice(2)}`.replace(/\.js$/, '.ts')
  }

  const relativeToFile = specifier.startsWith('.')

  if (!relativeToFile) {
    return undefined
  }

  const parts = from.split('/').slice(0, -1)
  for (const part of specifier.split('/')) {
    if (part === '..') {
      parts.pop()
    } else if (part !== '.') {
      parts.push(part)
    }
  }
  return parts.join('/').replace(/\.js$/, '.ts')
}

describe('generateDomainFiles', () => {
  /**
   * Only the edges have a schema, and the entity's is one of them: the domain
   * is born with its first aggregate's schema, exports it for the API's route
   * contracts to pick from, and references no contract package (PRJ-6).
   */
  it('holds its entity schema, and imports nothing from the API', () => {
    const files = generate('order', 'order-line', 'orl')

    expect(files['src/entities/order-line/order-line.schema.ts']).toContain(
      "export const orderLineSchema = z.object({\n  order_line_id: PrefixedIdSchema('orl').meta({",
    )
    expect(files['src/index.ts']).toContain(
      "export { orderLineSchema } from '@/entities/order-line/index.js'",
    )
    expect(files['README.md']).toContain('order-line.schema.ts')
    expect(files['README.md']).not.toContain('packages/contract')
    expect(files['tsconfig.build.json']).not.toContain('packages/contract')
    for (const source of Object.values(files)) {
      expect(source).not.toMatch(/@acme\/(?:api|contract)\b/u)
    }
  })

  /**
   * Every aggregate has its own folder under `entities/`, the first one
   * included, with its five files (PRJ-4) — and it is the aggregate it was
   * asked for, never one named after the domain (`billing.billing`).
   */
  it('is born with the five files of the aggregate it was asked for', () => {
    const files = generate('billing', 'subscription', 'sub')

    expect(files['src/entities/subscription/subscription.entity.ts']).toContain(
      "@Entity('billing.subscription')\nexport class Subscription extends TrackedEntity {",
    )
    expect(files['src/entities/subscription/subscription.entity.ts']).toContain(
      '  constructor(record: Row) {\n    super()\n',
    )
    expect(files['src/entities/subscription/subscription.mock.ts']).toContain(
      'export function mockSubscription(',
    )
    expect(files['src/entities/subscription/subscription.types.ts']).toContain(
      'export type SubscriptionListQuery = {',
    )
    expect(files['src/entities/subscription/subscription.schema.ts']).toContain(
      "  subscription_id: PrefixedIdSchema('sub').meta({",
    )
    expect(files['src/entities/subscription/index.ts']).toContain(
      "export { Subscription } from '@/entities/subscription/subscription.entity.js'",
    )
    for (const [path, source] of Object.entries(files)) {
      expect(source, path).not.toContain('billing_id')
      expect(source, path).not.toContain("'billing.billing'")
    }
  })

  /**
   * The key is the table's \`schema.id('<prefix>')\`: typed by the prefix the
   * owner gave, its example well-formed, its mock generated — never a uuid.
   */
  it('keys the entity by the id prefix it was given', () => {
    const files = generate('billing', 'subscription', 'sub')
    const schema =
      files['src/entities/subscription/subscription.schema.ts'] ?? ''
    const mock = files['src/entities/subscription/subscription.mock.ts'] ?? ''

    expect(schema).toContain(
      "import { PrefixedIdSchema } from '@turystack/fields'",
    )
    expect(schema).toMatch(/example: 'sub_[0-9A-Za-z]{24}',/u)
    expect(mock).toContain("import { generateId } from '@turystack/fields/id'")
    expect(mock).toContain("    subscription_id: generateId('sub'),")
    for (const [path, source] of Object.entries(files)) {
      expect(source, path).not.toMatch(/uuid/iu)
    }
  })

  it('writes the table of a kebab-case aggregate under the domain prefix, in snake_case', () => {
    const files = generate('order-item', 'line-item')

    expect(files['src/entities/line-item/line-item.entity.ts']).toContain(
      "@Entity('order_item.line_item')\nexport class LineItem extends TrackedEntity {",
    )
  })

  it.each([
    [
      'order',
      'order',
    ],
    [
      'order-item',
      'line-item',
    ],
  ])(
    'emits exactly the files of the %s domain, its entity %s under entities/',
    (name, entity) => {
      expect(Object.keys(generate(name, entity)).sort()).toEqual(
        [
          'README.md',
          'biome.jsonc',
          'package.json',
          'src/index.ts',
          `src/entities/${entity}/${entity}.entity.test.ts`,
          `src/entities/${entity}/${entity}.entity.ts`,
          `src/entities/${entity}/${entity}.mock.ts`,
          `src/entities/${entity}/${entity}.schema.ts`,
          `src/entities/${entity}/${entity}.types.ts`,
          `src/entities/${entity}/index.ts`,
          `src/support/${name}.exceptions.ts`,
          'tsconfig.build.json',
          'tsconfig.json',
          'vitest.config.ts',
        ].sort(),
      )
    },
  )

  it('writes no entity file at the root of src', () => {
    const roots = Object.keys(generate('billing', 'subscription')).filter(
      (path) => /^src\/[^/]+\.(?:schema|types|entity|mock)\.ts$/u.test(path),
    )

    expect(roots).toEqual([])
  })

  it('never leaves a placeholder uninterpolated in a path', () => {
    for (const path of Object.keys(generate('order-item'))) {
      expect(path).not.toContain('${')
    }
  })

  it.each([
    'order',
    'order-item',
  ])(
    'resolves every in-package import of the %s domain to a generated file that exports the name',
    (name) => {
      const files = generate(name)
      let checked = 0

      for (const [path, source] of Object.entries(files)) {
        const typescriptFile = path.endsWith('.ts')

        if (!typescriptFile) {
          continue
        }
        for (const { names, specifier } of importsOf(source)) {
          const target = resolveInPackage(path, specifier)
          if (target === undefined) {
            continue
          }
          checked += 1

          expect(files, `${path} imports ${specifier}`).toHaveProperty([
            target,
          ])
          for (const imported of names) {
            expect(files[target], `${target} exports ${imported}`).toMatch(
              // Declared there, or re-exported by an aggregate's barrel.
              new RegExp(
                `export (?:(?:const|type|function|class) ${imported}\\b|(?:type )?\\{[^}]*\\b${imported}\\b[^}]*\\})`,
              ),
            )
          }
        }
      }

      // The domain's barrel re-exports the schema and the list query from the
      // aggregate's barrel and the exception catalogue (four in-package
      // imports), the aggregate's barrel its four files, the entity and the mock
      // import the schema, the mock the entity, and the entity's test the
      // schema and the mock.
      expect(checked).toBe(13)
    },
  )

  it('points the package entry at the barrel it generates', () => {
    const files = generate('order')
    const manifest = JSON.parse(files['package.json'] ?? '{}')

    expect(manifest.main).toBe('./dist/index.js')
    expect(files).toHaveProperty([
      'src/index.ts',
    ])
  })
})

describe('the test a domain is born with', () => {
  /**
   * The root `pnpm test` runs every package, and the backend preset has no
   * `passWithNoTests`: `add domain orders` used to leave a package whose
   * Vitest exited 1 with "No test files found", and the repository red.
   */
  it.each([
    'orders',
    'order-item',
  ])('is inside what Vitest collects for %s', (name) => {
    const files = generate(name, 'line-item')
    const config = files['vitest.config.ts'] ?? ''
    const tests = Object.keys(files).filter((path) =>
      /^src\/.+\.test\.ts$/u.test(path),
    )

    expect(config).toContain("'src/**/*.test.ts',")
    expect(tests.sort()).toEqual([
      'src/entities/line-item/line-item.entity.test.ts',
    ])
  })

  /**
   * `InferExceptionCodes` over one module is `never`: the code type of a
   * domain was empty and nothing failed.
   */
  it('types the codes of its one module', () => {
    const files = generate('orders')
    const catalogue = files['src/support/orders.exceptions.ts'] ?? ''

    expect(catalogue).toContain(
      'export type OrdersExceptionCode = InferCreateExceptions<typeof ordersExceptions>',
    )
    expect(catalogue).not.toContain('InferExceptionCodes')
  })

  /** A test that imports `@/…` needs the alias: Vitest does not read `paths`. */
  it('resolves the `@/` imports the package is written with', () => {
    const config = generate('orders')['vitest.config.ts'] ?? ''

    expect(config).toContain("'@': path.resolve(root, 'src'),")
  })

  /**
   * `createExceptions` refuses a prefix that is not snake_case, so a
   * kebab-case domain's catalogue carries its name with `_` for `-`.
   */
  it("prefixes a kebab-case domain's codes in snake_case", () => {
    const files = generate('order-item')
    const catalogue = files['src/support/order-item.exceptions.ts'] ?? ''

    expect(catalogue).toContain("exceptions.module('order_item', {")
    expect(catalogue).not.toContain("'order-item.")
  })
})
