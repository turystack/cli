import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { afterEach, describe, expect, it, vi } from 'vitest'

import { DEFAULT_FEATURES } from '../questions/features.js'
import { brandOf } from './brand.js'
import {
  generateThemeFiles,
  THEME_SCRIPTS,
  THEME_TEMPLATE_DIRECTORY,
} from './theme.js'

const SOURCE_ROOT = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../../../../..',
)

/**
 * native-ui, which the theme package installs: its converter and its built
 * token contract. The build imports it, so the package on disk links it.
 */
const NATIVE_UI = resolve(SOURCE_ROOT, 'native-ui')
const NATIVE_SCRIPT = resolve(NATIVE_UI, 'scripts/theme-from-css.mjs')
const NATIVE_CONTRACT = resolve(NATIVE_UI, 'dist/contract/index.js')
const HAS_NATIVE_UI = existsSync(NATIVE_SCRIPT) && existsSync(NATIVE_CONTRACT)

/** A react-ui stylesheet in miniature: tokens in each place react-ui sets them. */
const BASE_FIXTURE = `@layer properties{@supports (x:y){:root,:host{--shimmer-angle:20deg}*,:before{--tw-translate-x:0}}}
@layer theme{:root,:host{--font-sans:"Geist Variable", sans-serif;--font-mono:ui-monospace, monospace;--font-heading:var(--font-sans);--color-foreground:var(--foreground)}}
@layer base{*{border-color:var(--border)}}
.button{color:var(--primary)}
.dark\\:bg-muted:is(.dark *){background-color:var(--muted)}
:root{--radius:.625rem;--background:oklch(100% 0 0);--foreground:oklch(14.5% 0 0);--primary:oklch(20.5% 0 0);--border:oklch(92.2% 0 0);--chart-1:oklch(64.6% .222 41.116)}
.dark{--background:oklch(14.5% 0 0);--foreground:oklch(98.5% 0 0);--primary:oklch(98.5% 0 0);--border:oklch(26.9% 0 0)}
`

type Declaration = Record<
  string,
  {
    fonts?: boolean
    target: string
  }
>

type BuildModule = {
  build: (root: string) => boolean
  buildTheme: (input: {
    base: string
    source: string
    theme: {
      fonts: boolean
      name: string
      target: string
    }
    defaults?: unknown
  }) => {
    errors: string[]
    files: {
      contents: string
      file: string
    }[]
  }
  baseCss: (stylesheet: string) => string
  completeCss: (input: { base: string; name: string; theme: string }) => string
  structuralSelectors: (css: string) => string[]
}

type NativeModule = {
  NATIVE_TOKENS: unknown
  themeFromCss: unknown
}

const directories: string[] = []

afterEach(() => {
  vi.restoreAllMocks()
  for (const directory of directories.splice(0)) {
    rmSync(directory, {
      force: true,
      recursive: true,
    })
  }
})

/** The generated package on disk, with a react-ui whose stylesheet is `base`. */
function writePackage(base = BASE_FIXTURE): string {
  const root = mkdtempSync(resolve(tmpdir(), 'turystack-theme-'))
  directories.push(root)

  const files = generateThemeFiles({
    brand: BRAND,
    devDependencies: {},
    features: DEFAULT_FEATURES,
    project: 'acme',
  })
  for (const [path, contents] of Object.entries(files)) {
    mkdirSync(dirname(resolve(root, path)), {
      recursive: true,
    })
    writeFileSync(resolve(root, path), contents)
  }

  const reactUi = resolve(root, 'node_modules/@turystack/react-ui')
  mkdirSync(reactUi, {
    recursive: true,
  })
  writeFileSync(
    resolve(reactUi, 'package.json'),
    JSON.stringify({
      exports: {
        './styles.css': './index.css',
      },
      name: '@turystack/react-ui',
    }),
  )
  writeFileSync(resolve(reactUi, 'index.css'), base)
  // The brand package beside it, as the workspace links it.
  const brand = resolve(root, 'node_modules/@acme/brand')
  mkdirSync(resolve(brand, 'src'), {
    recursive: true,
  })
  writeFileSync(
    resolve(brand, 'package.json'),
    JSON.stringify({
      exports: {
        './brand.json': './src/brand.json',
      },
      name: '@acme/brand',
    }),
  )
  writeFileSync(
    resolve(brand, 'src/brand.json'),
    JSON.stringify(brandOf(BRAND)),
  )
  // The installed native-ui, as a local workspace links it.
  symlinkSync(NATIVE_UI, resolve(root, 'node_modules/@turystack/native-ui'))

  return root
}

function declare(root: string, themes: Declaration): void {
  writeFileSync(resolve(root, 'themes.json'), JSON.stringify(themes))
}

function writeTheme(root: string, name: string, css: string): void {
  mkdirSync(resolve(root, 'themes', name), {
    recursive: true,
  })
  writeFileSync(resolve(root, 'themes', name, 'theme.css'), css)
}

function writeDefaults(root: string, name: string, json: string): void {
  mkdirSync(resolve(root, 'themes', name), {
    recursive: true,
  })
  writeFileSync(resolve(root, 'themes', name, 'defaults.json'), json)
}

function load<Module>(root: string, path: string): Promise<Module> {
  return import(pathToFileURL(resolve(root, path)).href)
}

function exportsOf(root: string): Record<string, unknown> {
  return JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8')).exports
}

const BRAND = {
  color: '#0B6BCB',
  product: 'Acme',
}

describe('generateThemeFiles', () => {
  it('keeps a coloured brand in the dark scheme, and leaves an ink one to the library', () => {
    const themeOf = (color: string) =>
      generateThemeFiles({
        brand: {
          color,
          product: 'Acme',
        },
        devDependencies: {},
        features: DEFAULT_FEATURES,
        project: 'acme',
      })['themes/web/theme.css']

    expect(themeOf('#0B6BCB')).toContain('--primary: var(--brand-primary);')
    expect(themeOf('#14161B')).not.toContain('var(--brand-primary)')
  })

  it('declares one theme, web, and exports only it', () => {
    const files = generateThemeFiles({
      brand: BRAND,
      devDependencies: {
        '@turystack/react-ui': 'file:../../react-ui',
      },
      features: DEFAULT_FEATURES,
      project: 'acme',
    })
    const manifest = JSON.parse(files['package.json'] ?? '{}')

    expect(Object.keys(files).sort()).toEqual([
      'README.md',
      'biome.jsonc',
      'package.json',
      'scripts/build-themes.mjs',
      'scripts/native-theme.mjs',
      'themes.json',
      'themes/web/theme.css',
    ])
    expect(JSON.parse(files['themes.json'] ?? '{}')).toEqual({
      web: {
        target: 'web',
      },
    })
    expect(manifest.exports).toEqual({
      './web': {
        default: './dist/web.css',
        style: './dist/web.css',
      },
      './web/defaults': {
        default: './dist/web.defaults.json',
        types: './dist/web.defaults.ts',
      },
    })
    expect(Object.keys(manifest.exports['./web'])).toEqual([
      'style',
      'default',
    ])
    expect(Object.keys(manifest.exports['./web/defaults'])).toEqual([
      'types',
      'default',
    ])
    // The workspace's typecheck builds the theme before the apps read it.
    expect(manifest.scripts.typecheck).toBe('node scripts/build-themes.mjs')
    expect(files['themes/web/defaults.json']).toBeUndefined()
    expect(manifest.devDependencies).toEqual({
      '@turystack/react-ui': 'file:../../react-ui',
    })
    expect(files['themes/web/theme.css']).toContain('turystack:unfilled')
  })

  it('ships the build scripts as the template files, unchanged', () => {
    const files = generateThemeFiles({
      brand: BRAND,
      devDependencies: {},
      features: DEFAULT_FEATURES,
      project: 'acme',
    })

    for (const path of THEME_SCRIPTS) {
      expect(files[path]).toBe(
        readFileSync(resolve(THEME_TEMPLATE_DIRECTORY, path), 'utf8'),
      )
    }
  })
})

describe.skipIf(!HAS_NATIVE_UI)('the theme build', () => {
  it('writes a complete web theme and leaves the exports as generated', async () => {
    const root = writePackage()
    const before = readFileSync(resolve(root, 'package.json'), 'utf8')
    writeTheme(
      root,
      'web',
      ':root { --primary: oklch(0.5 0.2 260); }\n.button { text-transform: uppercase; }\n',
    )
    const { build } = await load<BuildModule>(root, 'scripts/build-themes.mjs')
    vi.spyOn(console, 'log').mockImplementation(() => undefined)

    expect(build(root)).toBe(true)

    const css = readFileSync(resolve(root, 'dist/web.css'), 'utf8')
    // Every token of the base, light, dark and layered, and none of Tailwind's own.
    for (const token of [
      '--radius: .625rem;',
      '--chart-1: oklch(64.6% .222 41.116);',
      '--background: oklch(14.5% 0 0);',
      '--font-sans: "Geist Variable", sans-serif;',
      '--color-foreground: var(--foreground);',
    ]) {
      expect(css).toContain(token)
    }
    expect(css).not.toContain('--tw-')
    expect(css).not.toContain('--shimmer-angle')
    expect(css).toMatch(/@layer theme \{\n {2}:root, :host \{/u)
    // The theme after the base, so its value wins; its rules kept whole.
    expect(css.indexOf('--primary: oklch(0.5 0.2 260)')).toBeGreaterThan(
      css.indexOf('--primary: oklch(20.5% 0 0)'),
    )
    expect(css).toContain('.button { text-transform: uppercase; }')
    // The brand's primary between the library's and the theme's: over the
    // neutral one, under whatever the theme says.
    const brandPrimary = css.indexOf(
      `--primary: ${brandOf(BRAND).colors.primary};`,
    )

    expect(brandPrimary).toBeGreaterThan(
      css.indexOf('--primary: oklch(20.5% 0 0)'),
    )
    expect(css.indexOf('--primary: oklch(0.5 0.2 260)')).toBeGreaterThan(
      brandPrimary,
    )
    expect(css).toContain(
      `--primary-foreground: ${brandOf(BRAND).colors.primaryForeground};`,
    )
    expect(css).toContain('@acme/brand/brand.json — the brand')
    // Light only: a plain `:root` after the library's `.dark` would win on the
    // dark page too, and draw the brand's near-black button on near-black.
    expect(css).toContain(
      `:root:where(:not(.dark)) {\n  --primary: ${brandOf(BRAND).colors.primary};`,
    )
    // The page wears the brand before and after its styles arrive.
    for (const [token, value] of Object.entries({
      background: brandOf(BRAND).colors.background,
      border: brandOf(BRAND).colors.border,
      'brand-text': brandOf(BRAND).colors.text,
      'brand-warning-text': brandOf(BRAND).colors.warningText,
      card: brandOf(BRAND).colors.card,
      foreground: brandOf(BRAND).colors.text,
      'muted-foreground': brandOf(BRAND).colors.muted,
    })) {
      expect(css).toContain(`  --${token}: ${value};`)
    }
    expect(css).not.toMatch(
      new RegExp(
        `(?:^|\\n):root \\{\\n  --primary: ${brandOf(BRAND).colors.primary};`,
        'u',
      ),
    )
    expect(readFileSync(resolve(root, 'package.json'), 'utf8')).toBe(before)
    expect(readdirSync(resolve(root, 'dist')).sort()).toEqual([
      'web.css',
      'web.defaults.json',
      'web.defaults.ts',
    ])
    // No defaults.json: the theme still exports its (empty) defaults.
    expect(
      JSON.parse(readFileSync(resolve(root, 'dist/web.defaults.json'), 'utf8')),
    ).toEqual({})
  })

  it('builds a theme’s defaults.json into the JSON the app bundles and the module it type-checks', async () => {
    const root = writePackage()
    writeTheme(root, 'web', ':root { --primary: #0a0; }\n')
    writeDefaults(
      root,
      'web',
      '{ "FormField": { "labelFloating": true }, "Input": { "size": "lg" } }',
    )
    const { build } = await load<BuildModule>(root, 'scripts/build-themes.mjs')
    vi.spyOn(console, 'log').mockImplementation(() => undefined)

    expect(build(root)).toBe(true)

    expect(
      JSON.parse(readFileSync(resolve(root, 'dist/web.defaults.json'), 'utf8')),
    ).toEqual({
      FormField: {
        labelFloating: true,
      },
      Input: {
        size: 'lg',
      },
    })
    const module = readFileSync(resolve(root, 'dist/web.defaults.ts'), 'utf8')
    expect(module).toContain(
      "import type { ComponentDefaults } from '@turystack/react-ui'",
    )
    expect(module).toMatch(
      /const defaults = \{\n {2}"FormField": \{\n {4}"labelFloating": true\n {2}\},/u,
    )
    expect(module).toContain('} as const satisfies ComponentDefaults')
    expect(module).toContain('export default defaults')
  })

  it('refuses defaults.json that is not components of primitive props, and writes nothing', async () => {
    const root = writePackage()
    writeDefaults(
      root,
      'web',
      '{ "formField": { "labelFloating": true }, "Input": { "Size": ["lg"] }, "Card": 3 }',
    )
    const { build } = await load<BuildModule>(root, 'scripts/build-themes.mjs')
    const errors: string[] = []
    vi.spyOn(console, 'error').mockImplementation((...parts: string[]) => {
      errors.push(parts.join(' '))
    })

    expect(build(root)).toBe(false)

    expect(errors).toEqual([
      'theme web: defaults.json: "formField" is a react-ui component name in PascalCase',
      'theme web: defaults.json: Input.Size is a prop name in camelCase',
      'theme web: defaults.json: Input.Size is a string, number, boolean or null',
      'theme web: defaults.json: Card is an object of props',
    ])
    expect(existsSync(resolve(root, 'dist'))).toBe(false)
  })

  it('refuses defaults.json beside a native theme: react-ui reads them, the phones do not', async () => {
    const root = writePackage()
    writeTheme(root, 'phone', ':root { --primary: #25d366; }\n')
    writeDefaults(root, 'phone', '{ "FormField": { "labelFloating": true } }')
    declare(root, {
      phone: {
        target: 'native',
      },
    })
    const { build } = await load<BuildModule>(root, 'scripts/build-themes.mjs')
    const errors: string[] = []
    vi.spyOn(console, 'error').mockImplementation((...parts: string[]) => {
      errors.push(parts.join(' '))
    })
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)

    expect(build(root)).toBe(false)

    expect(errors).toEqual([
      'theme phone: defaults.json: defaults are a web option: react-ui reads them',
    ])
  })

  it('refuses CSS that fakes behaviour from how components sit, naming the selector and defaults.json', async () => {
    const root = writePackage()
    writeTheme(
      root,
      'web',
      [
        '/* a + b in a comment is not a selector */',
        '.form-field:has(> .label-root + .input-root) > .label-root { position: absolute; }',
        '@layer components { .form-field > .label-root + .select-root .select-trigger { padding-top: 1rem; } }',
        '.form-field:has(.select-root) { gap: 0; }',
        '',
      ].join('\n'),
    )
    const { build } = await load<BuildModule>(root, 'scripts/build-themes.mjs')
    const errors: string[] = []
    vi.spyOn(console, 'error').mockImplementation((...parts: string[]) => {
      errors.push(parts.join(' '))
    })

    expect(build(root)).toBe(false)

    const advice =
      '— behaviour is a component default: declare it in themes/web/defaults.json (e.g. { "FormField": { "labelFloating": true } }), never in CSS'
    expect(errors).toEqual([
      `theme web: themes/web/theme.css: ".form-field:has(> .label-root + .input-root) > .label-root" ${advice}`,
      `theme web: themes/web/theme.css: ".form-field > .label-root + .select-root .select-trigger" ${advice}`,
      `theme web: themes/web/theme.css: ".form-field:has(.select-root)" ${advice}`,
    ])
    expect(existsSync(resolve(root, 'dist'))).toBe(false)
  })

  it('keeps the look a theme writes: values, own content, states, attribute operators', async () => {
    const root = writePackage()
    const { structuralSelectors } = await load<BuildModule>(
      root,
      'scripts/build-themes.mjs',
    )

    expect(
      structuralSelectors(
        [
          ':root { --gap: calc(1px + 2px); }',
          '.button:has(> svg) { padding-inline: 1rem; }',
          '.card-root:not(:has(> .card-footer)) { padding-bottom: 1.5rem; }',
          ':is(.currency-input-root, .phone-input-root):has(.input-field[aria-invalid="true"]) { border-color: red; }',
          '.badge[class~="x"] { color: red; }',
          '.table-row:nth-child(2n+1) { background: none; }',
          '.dark & { .select-trigger { color: red; } }',
          '@media (min-width: 40rem) { .form-floating-label[data-resting] { top: 50%; } }',
          '@font-face { font-family: "A + B"; src: url("a+b.woff2"); }',
        ].join('\n'),
      ),
    ).toEqual([])
  })

  it('builds a second theme from one file and one declaration, and the exports follow', async () => {
    const root = writePackage()
    writeTheme(root, 'phone', ':root { --primary: #25d366; }\n')
    writeTheme(root, 'checkout', ':root { --radius: 0; }\n')
    declare(root, {
      checkout: {
        target: 'web',
      },
      phone: {
        fonts: false,
        target: 'native',
      },
      web: {
        target: 'web',
      },
    })
    const { build } = await load<BuildModule>(root, 'scripts/build-themes.mjs')
    vi.spyOn(console, 'log').mockImplementation(() => undefined)
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)

    expect(build(root)).toBe(true)

    expect(readdirSync(resolve(root, 'dist')).sort()).toEqual([
      'checkout.css',
      'checkout.defaults.json',
      'checkout.defaults.ts',
      'phone.theme.json',
      'web.css',
      'web.defaults.json',
      'web.defaults.ts',
    ])
    const phone = JSON.parse(
      readFileSync(resolve(root, 'dist/phone.theme.json'), 'utf8'),
    )
    expect(phone.colors.primary).toEqual({
      dark: '#FAFAFA',
      light: '#25D366',
    })
    // Complete: what the theme left alone comes from the base.
    expect(phone.colors.background).toEqual({
      dark: '#0A0A0A',
      light: '#FFFFFF',
    })
    expect(phone.radius).toEqual({
      lg: 10,
      md: 8,
      sm: 6,
    })
    expect(phone.fonts).toBeUndefined()
    // In the declaration's order.
    expect(Object.keys(exportsOf(root))).toEqual([
      './checkout',
      './checkout/defaults',
      './phone',
      './web',
      './web/defaults',
    ])
    expect(exportsOf(root)['./phone']).toBe('./dist/phone.theme.json')

    // Taken out again, the files and the exports go with it.
    declare(root, {
      web: {
        target: 'web',
      },
    })
    expect(build(root)).toBe(true)
    expect(readdirSync(resolve(root, 'dist')).sort()).toEqual([
      'web.css',
      'web.defaults.json',
      'web.defaults.ts',
    ])
    expect(Object.keys(exportsOf(root))).toEqual([
      './web',
      './web/defaults',
    ])
  })

  it('refuses a declaration it cannot build, and writes nothing', async () => {
    const root = writePackage()
    declare(root, {
      Brand: {
        target: 'print',
      },
      web: {
        fonts: false,
        target: 'web',
      },
    })
    const { build } = await load<BuildModule>(root, 'scripts/build-themes.mjs')
    const errors: string[] = []
    vi.spyOn(console, 'error').mockImplementation((...parts: string[]) => {
      errors.push(parts.join(' '))
    })

    expect(build(root)).toBe(false)

    expect(errors).toEqual([
      'theme Brand: a theme is named in kebab-case',
      'theme Brand: target is "web" or "native"',
      'theme web: fonts is a native option',
      'theme Brand: themes/Brand/theme.css is missing',
    ])
    expect(existsSync(resolve(root, 'dist'))).toBe(false)
  })

  it('leads the built file with the theme’s @import, a URL with a ";" whole', async () => {
    const root = writePackage()
    const { completeCss } = await load<BuildModule>(
      root,
      'scripts/build-themes.mjs',
    )
    const font =
      "@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;700&display=swap');"

    const css = completeCss({
      base: ':root {\n  --primary: red;\n}\n',
      name: 'web',
      theme: `/* the face */\n${font}\n:root { --font-sans: 'Inter', sans-serif; }\n`,
    })

    expect(css.split('\n')[1]).toBe(font)
    expect(css.match(/@import/gu)).toHaveLength(1)
    expect(css.indexOf(":root { --font-sans: 'Inter'")).toBeGreaterThan(
      css.indexOf('--primary: red'),
    )
  })
})

/**
 * The native emitter is native-ui's converter, imported from the installed
 * package: no copy, so nothing to hold to the script.
 */
describe.skipIf(!HAS_NATIVE_UI)('the native emitter', () => {
  it('is native-ui’s converter and token contract, not a copy', async () => {
    const root = writePackage()
    const emitter = await load<NativeModule>(root, 'scripts/native-theme.mjs')
    const converter = (await import(pathToFileURL(NATIVE_SCRIPT).href)) as {
      themeFromCss: unknown
    }
    const contract = (await import(pathToFileURL(NATIVE_CONTRACT).href)) as {
      tokens: unknown
    }

    expect(emitter.themeFromCss).toBe(converter.themeFromCss)
    expect(emitter.NATIVE_TOKENS).toBe(contract.tokens)
    expect(
      readFileSync(
        resolve(THEME_TEMPLATE_DIRECTORY, 'scripts/native-theme.mjs'),
        'utf8',
      ),
    ).not.toMatch(/export function/u)
  })

  it('refuses a theme with no :root, as native-ui does', async () => {
    const root = writePackage()
    const { buildTheme } = await load<BuildModule>(
      root,
      'scripts/build-themes.mjs',
    )

    const built = buildTheme({
      base: '',
      source: '.dark { --primary: #000 }\n',
      theme: {
        fonts: true,
        name: 'phone',
        target: 'native',
      },
    })

    expect(built.errors.join('\n')).toMatch(/no :root/u)
  })
})

describe.skipIf(!HAS_NATIVE_UI)('the brand the theme reads', () => {
  it('fails the build when the brand package cannot be read, naming it', async () => {
    const root = writePackage()
    writeTheme(root, 'web', '')
    rmSync(resolve(root, 'node_modules/@acme/brand'), {
      force: true,
      recursive: true,
    })
    const { build } = await load<BuildModule>(root, 'scripts/build-themes.mjs')
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)

    expect(build(root)).toBe(false)
    expect(error.mock.calls.flat().join(' ')).toContain(
      '@acme/brand/brand.json could not be read',
    )
  })
})
