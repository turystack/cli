/**
 * Builds every theme `themes.json` declares into `dist/`, and keeps the
 * package's `exports` equal to that list.
 *
 * A theme is `themes/<name>/theme.css`, and it writes only what it changes.
 * The build puts it over `@turystack/react-ui`'s own tokens and the brand's
 * colours (`<scope>/brand`'s `brand.json`, the one the apps and the
 * e-mails read), so what comes out is complete: every token react-ui reads,
 * each with this theme's value, the brand's, or the library's neutral one.
 *
 * - `target: 'web'` writes `dist/<name>.css`, exported as `./<name>` (an app's
 *   `styles.css` imports it after the library's stylesheet).
 * - `target: 'native'` writes `dist/<name>.theme.json`, the file
 *   `TuryThemeValues` reads on iOS and Android, exported as `./<name>`;
 *   `fonts: false` leaves the faces out, for a web face the app does not ship.
 *
 * A web theme is its look (`theme.css`) and, optionally, its behaviour:
 * `themes/<name>/defaults.json`, the component defaults react-ui's
 * `TuryProvider` takes (`{ "FormField": { "labelFloating": true } }`). Every
 * web theme exports `./<name>/defaults` — `{}` when it declares none, so an
 * app imports it unconditionally: `dist/<name>.defaults.json` for the bundler
 * and `dist/<name>.defaults.ts` for the app's type check, which holds the
 * object to react-ui's `ComponentDefaults` with `satisfies`.
 *
 * Behaviour never lives in the CSS: a selector that reacts to how components
 * are arranged (`.form-field:has(> .label-root + .input-root)`) fails the
 * build and points at `defaults.json`.
 *
 *     node scripts/build-themes.mjs            build once
 *     node scripts/build-themes.mjs --watch    build, then again on each change
 */

import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  watch,
  writeFileSync,
} from 'node:fs'
import { createRequire } from 'node:module'
import { relative, resolve, sep } from 'node:path'
import process from 'node:process'
import { pathToFileURL } from 'node:url'

import {
  declarations,
  NATIVE_TOKENS,
  stripComments,
  themeFromCss,
  topLevelBlocks,
} from './native-theme.mjs'

const PACKAGE_ROOT = resolve(import.meta.dirname, '..')

/** Where react-ui's tokens are read from: its published stylesheet. */
const BASE_STYLESHEET = '@turystack/react-ui/styles.css'

/** The brand's data, in the brand package of this package's own scope. */
const BRAND_DATA = 'brand/brand.json'

const TARGETS = new Set([
  'native',
  'web',
])
const THEME_NAME = /^[a-z][a-z0-9-]*$/
const LIGHT_SELECTORS = new Set([
  ':root',
  ':host',
  'html',
])
const DARK_SELECTORS = new Set([
  '.dark',
])

/** `:root, :host` → [':root', ':host']. */
const selectorList = (selector) =>
  selector.split(',').map((part) => part.trim())

/**
 * The themes `themes.json` declares, in its order: `{ name, target, fonts }`,
 * and what is wrong with the declaration (`errors`).
 */
export function readDeclarations(root = PACKAGE_ROOT) {
  const errors = []
  const declared = JSON.parse(
    readFileSync(resolve(root, 'themes.json'), 'utf8'),
  )
  const themes = Object.entries(declared).map(([name, options]) => ({
    fonts: options?.fonts ?? true,
    name,
    target: options?.target,
  }))

  for (const theme of themes) {
    if (!THEME_NAME.test(theme.name)) {
      errors.push(`${theme.name}: a theme is named in kebab-case`)
    }
    if (!TARGETS.has(theme.target)) {
      errors.push(`${theme.name}: target is "web" or "native"`)
    }
    if (theme.target === 'web' && theme.fonts !== true) {
      errors.push(`${theme.name}: fonts is a native option`)
    }
  }

  return {
    errors,
    themes,
  }
}

/**
 * react-ui's tokens, as CSS: every custom property its stylesheet sets on
 * `:root` (light) and `.dark` (dark), kept in the cascade layer it set them
 * in — the colours and the radius unlayered, the faces and the type scale in
 * Tailwind's `theme` layer — so a theme overrides them exactly as it would
 * override the library's own stylesheet. Tailwind's internal `--tw-*`
 * properties are not tokens and stay out.
 */
export function baseCss(stylesheet) {
  const groups = new Map()

  const visit = (text, layer) => {
    for (const block of topLevelBlocks(text)) {
      if (block.selector.startsWith('@layer')) {
        visit(block.body, block.selector.slice('@layer'.length).trim())
        continue
      }
      const selectors = selectorList(block.selector)
      const isLight = selectors.every((selector) =>
        LIGHT_SELECTORS.has(selector),
      )
      const isDark = selectors.every((selector) => DARK_SELECTORS.has(selector))
      if (!(isLight || isDark)) {
        continue
      }
      const key = `${layer}|${selectors.join(', ')}`
      const group = groups.get(key) ?? {
        layer,
        properties: new Map(),
        selector: selectors.join(', '),
      }
      for (const [name, value] of declarations(block.body)) {
        if (!name.startsWith('tw-')) {
          group.properties.set(name, value)
        }
      }
      groups.set(key, group)
    }
  }
  visit(stripComments(stylesheet), '')

  return [
    ...groups.values(),
  ]
    .filter((group) => group.properties.size > 0)
    .map((group) => {
      const indent = group.layer ? '    ' : '  '
      const body = [
        ...group.properties,
      ]
        .map(([name, value]) => `${indent}--${name}: ${value};`)
        .join('\n')
      const rule = `${group.selector} {\n${body}\n${indent.slice(2)}}`

      return group.layer
        ? `@layer ${group.layer} {\n  ${rule}\n}\n`
        : `${rule}\n`
    })
    .join('\n')
}

/**
 * The statements CSS allows only before every rule (`@charset`, `@import`),
 * taken out of a theme so they can lead the built file. A `;` or a brace
 * inside a comment, a string or `url(…)` (a font's URL often has one) does
 * not end anything.
 */
function leadingStatements(css) {
  const statements = []
  const kept = []
  let depth = 0
  let parentheses = 0
  let start = 0

  const close = (end) => {
    const item = css.slice(start, end)
    const code = stripComments(item).trim()
    if (/^@(charset|import)\b/.test(code)) {
      statements.push(code)
    } else {
      kept.push(item)
    }
    start = end
  }

  for (let index = 0; index < css.length; index++) {
    const char = css[index]
    if (char === '/' && css[index + 1] === '*') {
      const end = css.indexOf('*/', index + 2)
      index = end < 0 ? css.length : end + 1
    } else if (char === '"' || char === "'") {
      const end = css.indexOf(char, index + 1)
      index = end < 0 ? css.length : end
    } else if (char === '(') {
      parentheses++
    } else if (char === ')') {
      parentheses--
    } else if (char === '{') {
      depth++
    } else if (char === '}') {
      depth--
      if (depth === 0) {
        close(index + 1)
      }
    } else if (char === ';' && depth === 0 && parentheses === 0) {
      close(index + 1)
    }
  }
  kept.push(css.slice(start))

  return {
    rest: kept.join(''),
    statements,
  }
}

/**
 * The rule preludes of a stylesheet, nested ones included, with comments and
 * strings left out of the scan: `{ selector, atRule }` in source order. A
 * declaration value (`calc(1px + 2px)`) is never a prelude, so it never reads
 * as a combinator.
 */
export function rulePreludes(css) {
  const preludes = []
  let start = 0
  let parentheses = 0

  for (let index = 0; index < css.length; index++) {
    const char = css[index]
    if (char === '/' && css[index + 1] === '*') {
      const end = css.indexOf('*/', index + 2)
      index = end < 0 ? css.length : end + 1
    } else if (char === '"' || char === "'") {
      const end = css.indexOf(char, index + 1)
      index = end < 0 ? css.length : end
    } else if (char === '(') {
      parentheses++
    } else if (char === ')') {
      parentheses--
    } else if (parentheses > 0) {
      // inside url(…), :has(…), calc(…): nothing ends here
    } else if (char === '{') {
      const prelude = css
        .slice(start, index)
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .trim()
      preludes.push({
        atRule: prelude.startsWith('@'),
        selector: prelude,
      })
      start = index + 1
    } else if (char === '}' || char === ';') {
      start = index + 1
    }
  }

  return preludes
}

/** `a, b:is(c, d)` → ['a', 'b:is(c, d)']: commas outside parentheses only. */
function complexSelectors(selector) {
  const parts = []
  let depth = 0
  let start = 0
  for (let index = 0; index < selector.length; index++) {
    const char = selector[index]
    if (char === '(' || char === '[') {
      depth++
    } else if (char === ')' || char === ']') {
      depth--
    } else if (char === ',' && depth === 0) {
      parts.push(selector.slice(start, index).trim())
      start = index + 1
    }
  }
  parts.push(selector.slice(start).trim())
  return parts.filter(Boolean)
}

/**
 * The selector with every parenthesised and bracketed part blanked, so only
 * its own combinators remain: `.a:has(+ .b) [x~="y"]` → `.a:has(      ) [      ]`.
 */
function topLevel(selector) {
  let depth = 0
  let out = ''
  for (const char of selector) {
    if (char === '(' || char === '[') {
      depth++
      out += depth === 1 ? char : ' '
    } else if (char === ')' || char === ']') {
      depth--
      out += depth === 0 ? char : ' '
    } else {
      out += depth > 0 ? ' ' : char
    }
  }
  return out
}

/** The argument of every `:has(…)` in a selector, nested ones included. */
function hasArguments(selector) {
  const found = []
  let at = selector.indexOf(':has(')
  while (at >= 0) {
    let depth = 0
    const open = at + ':has'.length
    for (let index = open; index < selector.length; index++) {
      if (selector[index] === '(') {
        depth++
      } else if (selector[index] === ')') {
        depth--
        if (depth === 0) {
          found.push(selector.slice(open + 1, index))
          break
        }
      }
    }
    at = selector.indexOf(':has(', at + 1)
  }
  return found
}

const SIBLING = /[+~](?!=)/
const COMPONENT_ROOT = /\.[a-z][a-z0-9-]*-root(?![a-z0-9-])/

/** A sibling combinator whose two sides each name a class. */
function joinsClassesAsSiblings(selector) {
  const flat = topLevel(selector)
  for (let index = 0; index < flat.length; index++) {
    if (!SIBLING.test(flat[index]) || flat[index + 1] === '=') {
      continue
    }
    const before = flat.slice(0, index).trim().split(/\s|>/).pop() ?? ''
    const after =
      flat
        .slice(index + 1)
        .trim()
        .split(/\s|>|\+|~/)[0] ?? ''
    if (before.includes('.') && after.includes('.')) {
      return true
    }
  }
  return false
}

/**
 * The selectors that encode behaviour as structure: a `:has()` reaching across
 * components (a sibling combinator, or another component's `-root`), or a
 * sibling combinator between two component classes. `.button:has(> svg)` — a
 * component reading its own content — is look, and stays.
 */
export function structuralSelectors(css) {
  const offending = []
  for (const { atRule, selector } of rulePreludes(css)) {
    if (atRule) {
      continue
    }
    for (const complex of complexSelectors(selector)) {
      const reachesAcross = hasArguments(complex).some(
        (argument) =>
          SIBLING.test(topLevel(argument).replace(/[~|^$*]=/g, '')) ||
          COMPONENT_ROOT.test(argument),
      )
      if (reachesAcross || joinsClassesAsSiblings(complex)) {
        offending.push(complex)
      }
    }
  }
  return offending
}

const COMPONENT_NAME = /^[A-Z][A-Za-z0-9]*$/
const PROP_NAME = /^[a-z][A-Za-z0-9]*$/

const isPlainObject = (value) =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/**
 * What is wrong with a theme's `defaults.json`: an object of react-ui
 * component names, each an object of props with JSON primitives. Whether a
 * component and a prop are ones react-ui defaults is the app's type check,
 * against `ComponentDefaults`.
 */
export function defaultsErrors(defaults) {
  if (!isPlainObject(defaults)) {
    return [
      'defaults.json is an object of components: { "FormField": { "labelFloating": true } }',
    ]
  }
  const errors = []
  for (const [component, props] of Object.entries(defaults)) {
    if (!COMPONENT_NAME.test(component)) {
      errors.push(
        `defaults.json: "${component}" is a react-ui component name in PascalCase`,
      )
      continue
    }
    if (!isPlainObject(props)) {
      errors.push(`defaults.json: ${component} is an object of props`)
      continue
    }
    for (const [prop, value] of Object.entries(props)) {
      if (!PROP_NAME.test(prop)) {
        errors.push(
          `defaults.json: ${component}.${prop} is a prop name in camelCase`,
        )
      }
      const primitive =
        value === null ||
        [
          'boolean',
          'number',
          'string',
        ].includes(typeof value)
      if (!primitive) {
        errors.push(
          `defaults.json: ${component}.${prop} is a string, number, boolean or null`,
        )
      }
    }
  }
  return errors
}

/** The typed module an app's type check reads for a theme's defaults. */
export function defaultsModule({ defaults, name }) {
  return [
    `/* ${name} — built by scripts/build-themes.mjs from themes/${name}/defaults.json. Edit the theme, not this file. */`,
    "import type { ComponentDefaults } from '@turystack/react-ui'",
    '',
    `const defaults = ${JSON.stringify(defaults, null, 2)} as const satisfies ComponentDefaults`,
    '',
    'export default defaults',
    '',
  ].join('\n')
}

/**
 * The brand's colours as tokens, light only — its primary, and the page,
 * card, border and text the e-mails share with the web. Dark keeps the
 * library's, which colours chosen for a light page would not suit.
 *
 * Light only has to be said in the selector. Written after the library's
 * `.dark`, a plain `:root` ties with it and wins by order, so a dark page drew
 * the brand's near-black button on a near-black background.
 * `:where(:not(.dark))` keeps it off the dark page (`.dark` sits on `<html>`)
 * without adding specificity: a theme's own `:root` still wins over it.
 */
export function brandCss(brand) {
  const colors = brand?.colors ?? {}
  const declarations = [
    [
      'primary',
      colors.primary,
    ],
    [
      'primary-foreground',
      colors.primaryForeground,
    ],
    [
      'background',
      colors.background,
    ],
    [
      'card',
      colors.card,
    ],
    [
      'border',
      colors.border,
    ],
    [
      'foreground',
      colors.text,
    ],
    [
      'muted-foreground',
      colors.muted,
    ],
  ].filter(([, value]) => typeof value === 'string' && value !== '')

  if (declarations.length === 0) {
    return ''
  }

  // Every brand colour also as `--brand-<name>`, in both schemes, so a
  // theme's `.dark` reuses one instead of spelling the hex again.
  const brandVariables = Object.entries(colors)
    .filter(([, value]) => typeof value === 'string' && value !== '')
    .map(
      ([name, value]) =>
        `  --brand-${name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}: ${value};`,
    )

  return `:root {\n${brandVariables.join('\n')}\n}\n:root:where(:not(.dark)) {\n${declarations.map(([name, value]) => `  --${name}: ${value};`).join('\n')}\n}\n`
}

/**
 * The brand package's data (`<scope>/brand`, its `brand.json`), resolved
 * from this package; `undefined` with a reason when it cannot be read.
 */
export function readBrand(root, require) {
  const manifest = JSON.parse(
    readFileSync(resolve(root, 'package.json'), 'utf8'),
  )
  const scope = String(manifest.name ?? '').split('/')[0]
  const specifier = `${scope}/${BRAND_DATA}`

  try {
    return {
      brand: JSON.parse(readFileSync(require.resolve(specifier), 'utf8')),
      specifier,
    }
  } catch (error) {
    return {
      error: `${specifier} could not be read (${error.message})`,
      specifier,
    }
  }
}

/** A theme over react-ui's tokens and the brand's colour: the whole file a web theme is. */
export function completeCss({
  base,
  brand = '',
  brandSource = 'the brand',
  name,
  theme,
}) {
  const { rest, statements } = leadingStatements(theme)

  return [
    `/* ${name} — built by scripts/build-themes.mjs from themes/${name}/theme.css over ${BASE_STYLESHEET} and ${brandSource}. Edit the theme or the brand, not this file. */`,
    ...statements,
    '',
    `/* ${BASE_STYLESHEET} — the neutral tokens */`,
    base,
    ...(brand
      ? [
          `/* ${brandSource} — the brand's colour */`,
          brand,
        ]
      : []),
    `/* themes/${name}/theme.css */`,
    rest.trim(),
    '',
  ].join('\n')
}

/**
 * A web theme's export: the stylesheet. Export conditions match in order and
 * `default` must come last, so the order is spelled as entries, not left to
 * key sorting.
 */
function styleExport(file) {
  return Object.fromEntries([
    [
      'style',
      file,
    ],
    [
      'default',
      file,
    ],
  ])
}

/**
 * A web theme's defaults: the typed module for the type check, the JSON for
 * the bundler. `types` must come first, so the order is spelled as entries.
 */
function defaultsExport(name) {
  return Object.fromEntries([
    [
      'types',
      `./dist/${name}.defaults.ts`,
    ],
    [
      'default',
      `./dist/${name}.defaults.json`,
    ],
  ])
}

/**
 * The `exports` the declared themes make, in their order: `./<name>` each,
 * and `./<name>/defaults` beside every web theme.
 */
export function themeExports(themes) {
  return Object.fromEntries(
    themes.flatMap((theme) =>
      theme.target === 'web'
        ? [
            [
              `./${theme.name}`,
              styleExport(`./dist/${theme.name}.css`),
            ],
            [
              `./${theme.name}/defaults`,
              defaultsExport(theme.name),
            ],
          ]
        : [
            [
              `./${theme.name}`,
              `./dist/${theme.name}.theme.json`,
            ],
          ],
    ),
  )
}

/**
 * The behaviour a theme's CSS encodes as structure, as build errors.
 */
function structuralErrors({ name, source }) {
  return structuralSelectors(source).map(
    (selector) =>
      `themes/${name}/theme.css: "${selector}" — behaviour is a component default: declare it in themes/${name}/defaults.json (e.g. { "FormField": { "labelFloating": true } }), never in CSS`,
  )
}

/**
 * The files a declared theme builds into, and their text. `defaults` is the
 * parsed `defaults.json`, `undefined` when the theme has none.
 */
export function buildTheme({
  base,
  brand,
  brandSource,
  defaults,
  source,
  theme,
}) {
  const css = completeCss({
    base,
    brand,
    brandSource,
    name: theme.name,
    theme: source,
  })
  const structural = structuralErrors({
    name: theme.name,
    source,
  })

  if (theme.target === 'web') {
    const resolved = defaults ?? {}
    return {
      errors: [
        ...structural,
        ...defaultsErrors(resolved),
      ],
      files: [
        {
          contents: css,
          file: `${theme.name}.css`,
        },
        {
          contents: `${JSON.stringify(resolved, null, 2)}\n`,
          file: `${theme.name}.defaults.json`,
        },
        {
          contents: defaultsModule({
            defaults: resolved,
            name: theme.name,
          }),
          file: `${theme.name}.defaults.ts`,
        },
      ],
      warnings: [],
    }
  }

  const native = themeFromCss(css, NATIVE_TOKENS, {
    fonts: theme.fonts,
  })

  return {
    errors: [
      ...structural,
      ...(defaults === undefined
        ? []
        : [
            'defaults.json: defaults are a web option: react-ui reads them',
          ]),
      ...native.errors,
    ],
    files: [
      {
        contents: `${JSON.stringify(native.theme, null, 2)}\n`,
        file: `${theme.name}.theme.json`,
      },
    ],
    warnings: native.warnings,
  }
}

/** A theme's `defaults.json`, parsed; `undefined` when it has none. */
function readDefaults(root, name, errors) {
  const path = resolve(root, 'themes', name, 'defaults.json')
  if (!existsSync(path)) {
    return undefined
  }
  try {
    return JSON.parse(readFileSync(path, 'utf8'))
  } catch (error) {
    errors.push(
      `${name}: themes/${name}/defaults.json is not JSON (${error.message})`,
    )
    return undefined
  }
}

/** Builds every declared theme into `root/dist`; `false` when one failed. */
export function build(root = PACKAGE_ROOT) {
  const { errors, themes } = readDeclarations(root)
  const require = createRequire(resolve(root, 'package.json'))
  const base = baseCss(readFileSync(require.resolve(BASE_STYLESHEET), 'utf8'))
  const brand = readBrand(root, require)
  if (brand.error) {
    errors.push(brand.error)
  }
  const outputs = []

  for (const theme of themes) {
    const path = resolve(root, 'themes', theme.name, 'theme.css')
    if (!existsSync(path)) {
      errors.push(`${theme.name}: themes/${theme.name}/theme.css is missing`)
      continue
    }
    const output = buildTheme({
      base,
      brand: brandCss(brand.brand),
      brandSource: brand.specifier,
      defaults: readDefaults(root, theme.name, errors),
      source: readFileSync(path, 'utf8'),
      theme,
    })
    for (const warning of output.warnings) {
      console.warn('theme', theme.name, warning)
    }
    errors.push(...output.errors.map((error) => `${theme.name}: ${error}`))
    outputs.push(output)
  }

  if (errors.length > 0) {
    for (const error of errors) {
      console.error('theme', error)
    }

    return false
  }

  const dist = resolve(root, 'dist')
  mkdirSync(dist, {
    recursive: true,
  })
  const files = outputs.flatMap((output) => output.files)
  for (const output of files) {
    writeFileSync(resolve(dist, output.file), output.contents)
  }
  // A theme taken out of `themes.json` takes its files with it.
  const written = new Set(files.map((output) => output.file))
  for (const file of readdirSync(dist)) {
    if (!written.has(file)) {
      rmSync(resolve(dist, file), {
        force: true,
        recursive: true,
      })
    }
  }

  const manifestPath = resolve(root, 'package.json')
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
  const exports = themeExports(themes)
  if (JSON.stringify(manifest.exports) !== JSON.stringify(exports)) {
    manifest.exports = exports
    writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`)
    console.log('theme: package.json exports now follow themes.json')
  }

  console.log(
    'theme: built',
    files.map((output) => `dist/${output.file}`).join(', '),
  )

  return true
}

/** Builds, then builds again whenever a theme or the declaration changes. */
function buildOnChange(root) {
  build(root)
  let pending
  watch(
    root,
    {
      recursive: true,
    },
    (_event, file) => {
      const path = relative(root, resolve(root, String(file)))
      const watched = path === 'themes.json' || path.startsWith(`themes${sep}`)
      if (!watched) {
        return
      }
      clearTimeout(pending)
      pending = setTimeout(() => build(root), 50)
    },
  )
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  if (process.argv.includes('--watch')) {
    buildOnChange(PACKAGE_ROOT)
  } else if (!build(PACKAGE_ROOT)) {
    process.exitCode = 1
  }
}
