import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { renderBiomeConfig } from '../../../workspace/biome.js'
import type { GeneratedFiles } from '../../../workspace/fs.js'
import { workspaceScope } from '../../../workspace/names.js'
import type { Features } from '../questions/features.js'
import { BRAND_MARK, type BrandAnswers, brandOf, contrastOf } from './brand.js'
import { renderManifest } from './tsconfig.js'

// turystack-proof:pattern-data — this file emits the theme package as source text.

/**
 * The build ships as real files in `templates/theme`: two scripts, read — and
 * tested — as the files they become. They change nothing between projects.
 * `native-theme.mjs` holds no converter of its own: it imports
 * `@turystack/native-ui`'s (`theme-from-css` and the token contract).
 */
export const THEME_TEMPLATE_DIRECTORY = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../../../../templates/theme',
)

export const THEME_SCRIPTS = [
  'scripts/build-themes.mjs',
  'scripts/native-theme.mjs',
] as const

/**
 * The themes a new repository declares: one, `web`, which every web app
 * imports. Another is one more entry here and one more file — none ships
 * before a product asks for it.
 */
export const DECLARED_THEMES = {
  web: {
    target: 'web',
  },
} as const

/** The page of react-ui's dark scheme, as hex. */
const DARK_PAGE = '#0A0A0A'

/**
 * The library's dark scheme paints its primary near white, so a coloured brand
 * keeps its own there; an ink brand would vanish into a dark page.
 */
function renderDarkBrand(brand: BrandAnswers): string {
  const { colors } = brandOf(brand)
  const disappears = contrastOf(colors.primary, DARK_PAGE) < 3

  return disappears
    ? ''
    : `.dark {
  --primary: var(--brand-primary);
  --primary-foreground: var(--brand-primary-foreground);
}
`
}

/**
 * The `theme` package — the design, as named themes.
 *
 * Each theme is `themes/<name>/theme.css` and writes only what it changes; the
 * build puts it over `@turystack/react-ui`'s tokens, so every exported theme is
 * complete. `themes.json` declares them, each with its target — a web
 * stylesheet or the native theme JSON — and the build keeps `exports` equal
 * to that list.
 */
export function generateThemeFiles(context: {
  brand: BrandAnswers
  features: Features
  /**
   * `@turystack/react-ui` and its peers, and the config the build script is
   * checked with, already resolved to specs.
   */
  devDependencies: Record<string, string>
  project: string
}): GeneratedFiles {
  const scope = workspaceScope(context.project)

  return {
    // The build is Node code: the backend config checks `scripts/`.
    'biome.jsonc': renderBiomeConfig({
      kind: 'backend',
      nested: true,
      scope,
    }),
    'package.json': renderManifest({
      devDependencies: context.devDependencies,
      exports: {
        // biome-ignore assist/source/useSortedKeys: export conditions match in order
        './web': {
          style: './dist/web.css',
          default: './dist/web.css',
        },
        // biome-ignore assist/source/useSortedKeys: export conditions match in order
        './web/defaults': {
          types: './dist/web.defaults.ts',
          default: './dist/web.defaults.json',
        },
      },
      name: `${scope}/theme`,
      private: true,
      scripts: {
        build: 'node scripts/build-themes.mjs',
        dev: 'node scripts/build-themes.mjs --watch',
        // The apps type-check the theme's defaults module, so the workspace's
        // `typecheck` (topological: this package before the apps) builds it
        // first — and the build is this package's check: the selector gate
        // and the defaults' shape.
        typecheck: 'node scripts/build-themes.mjs',
      },
      type: 'module',
      version: '0.0.0',
    }),
    'README.md': `# ${scope}/theme

The design applied over \`@turystack/react-ui\`, as named themes — one per
purpose, each app importing the one it wears. A repository starts with one,
\`web\`, and every web app imports it on its first day:

\`\`\`css
/* apps/<app>/src/styles.css */
@import 'tailwindcss';
@import '@turystack/react-ui/styles.css';
@import '${scope}/theme/web';
\`\`\`

## A theme

\`themes/<name>/theme.css\` writes only what the theme changes, in three layers,
stopping at the first that suffices:

1. tokens — \`:root { --primary: …; --radius: … }\`, \`.dark { … }\` (a restyle is only this)
2. a slot — \`.button { text-transform: uppercase }\` (shape, not colour)
3. a state — \`.button[data-variant="destructive"] { … }\`

Override through the class each component publishes. A structural selector
(\`.card > div > span\`) binds the product to an arrangement the library may
change in a patch release; \`!important\` wins the argument while hiding which
rule was wrong.

## Behaviour is a default, never CSS

A theme is its look (\`theme.css\`) and, optionally, its behaviour:
\`themes/<name>/defaults.json\`, the component defaults react-ui's
\`TuryProvider\` takes — explicit props still win:

\`\`\`json
{ "FormField": { "labelFloating": true }, "Input": { "size": "lg" } }
\`\`\`

Every web theme exports \`${scope}/theme/<name>/defaults\` (\`{}\` when it has no
file), and every app's root layout passes it to \`TuryProvider\`. The app's type
check holds it to react-ui's \`ComponentDefaults\`, so a misspelt component, prop
or value fails \`pnpm typecheck\`.

The build refuses CSS that fakes behaviour from how components are arranged —
a \`:has()\` reaching a sibling or another component's \`-root\`
(\`.form-field:has(> .label-root + .input-root)\`), or a sibling combinator
between component classes. Such a rule covers the controls it lists and misses
the rest; the default reaches every one. A component reading its own content
(\`.button:has(> svg)\`) is look, and stays.

\`pnpm build\` puts each theme over react-ui's own tokens, so what it exports is
complete — every token, with the theme's value or the library's neutral one:

| \`target\` | Writes | Exported as |
| --- | --- | --- |
| \`web\` | \`dist/<name>.css\` | \`${scope}/theme/<name>\`, imported by an app's \`styles.css\` |
| \`web\` | \`dist/<name>.defaults.json\` (+ \`.ts\` for the type check) | \`${scope}/theme/<name>/defaults\`, passed to \`TuryProvider\` by the app's root layout |
| \`native\` | \`dist/<name>.theme.json\` | \`${scope}/theme/<name>\`, the file \`TuryThemeValues\` reads on iOS and Android |

The native file is written by \`@turystack/native-ui\`'s own converter (its
\`theme-from-css\` entry, the \`native-ui-theme\` bin), with native-ui's token
contract: \`scripts/native-theme.mjs\` only imports it.

## Another theme

One file and one declaration; the build and the exports follow:

1. \`themes/checkout/theme.css\` — what \`checkout\` changes;
2. \`themes.json\` — \`"checkout": { "target": "web" }\`
   (\`"target": "native"\` for the phones; \`"fonts": false\` leaves a face the
   app does not ship out of the native file);
3. \`pnpm --filter ${scope}/theme build\` writes \`dist/checkout.css\` and adds
   \`./checkout\` (and \`./checkout/defaults\`) to \`package.json\`'s \`exports\`;
   the app that wears it imports \`${scope}/theme/checkout\` instead of \`/web\`
   in \`styles.css\`, and \`${scope}/theme/checkout/defaults\` in its root layout.

A theme is chosen when the app is built, never switched at runtime.

## The brand's colours

The build reads \`${scope}/brand\` (\`src/brand.json\`) and writes the light
page from it — \`--primary\`, \`--background\`, \`--card\`, \`--border\`, the text
and the muted text — between react-ui's neutral tokens and this package's
\`theme.css\`: the web and the e-mails wear the same colours, and a theme that
says otherwise still wins. Each is also \`--brand-<name>\` in both schemes, for
a \`.dark\` to reuse. The mark and the favicon are the brand package's too
(\`/${BRAND_MARK}\`, from its \`public/\`), never this one's.
`,
    ...Object.fromEntries(
      THEME_SCRIPTS.map((path) => [
        path,
        readFileSync(resolve(THEME_TEMPLATE_DIRECTORY, path), 'utf8'),
      ]),
    ),
    'themes.json': `${JSON.stringify(DECLARED_THEMES, null, 2)}\n`,
    'themes/web/theme.css': `/*
 * The web theme.
 *
 * turystack:unfilled — nothing has been decided here yet. Every surface built
 * before this file is written renders in the component library's own
 * appearance, and the first person to notice will fix it inside a component,
 * which is the fork this file exists to prevent.
 *
 * Write only what changes; the build fills the rest from react-ui's tokens.
 * Fill it in three layers, in this order, and stop at the first that suffices:
 *
 *   1. tokens      :root { --primary: …; --radius: … }   a restyle is only this
 *   2. a slot      .button { text-transform: uppercase }  shape, not colour
 *   3. a state     .button[data-variant="destructive"] { … }
 */
${renderDarkBrand(context.brand)}`,
  }
}
