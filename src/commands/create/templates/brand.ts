import { renderBiomeConfig } from '../../../workspace/biome.js'
import type { GeneratedFiles } from '../../../workspace/fs.js'
import type { Features } from '../questions/features.js'
import { renderManifest, sortedRecord } from './tsconfig.js'

// turystack-proof:pattern-data — this file emits the brand package as source text.

/**
 * The folder of the brand package every web app serves as its public root
 * (Vite's `publicDir`): the favicon and the marks are one
 * file each, at the root of every app's origin, never a copy per app.
 */
export const BRAND_PUBLIC_DIRECTORY = 'public'

/** The symbol on its tile: the favicon, and the mark the shell and the sign-in draw. */
export const BRAND_MARK = 'mark.svg'

/** The wordmark: the symbol beside the name. */
export const BRAND_LOGO = 'logo.svg'

export const BRAND_ASSETS = [
  BRAND_LOGO,
  BRAND_MARK,
] as const

export type BrandAnswers = {
  /** The product's colour, hex. */
  color: string
  /** The product's name, as a person reads it. */
  product: string
}

const INK = '#14161B'

const PAPER = '#FFFFFF'

/** WCAG relative luminance of a `#rrggbb` colour. */
function luminanceOf(color: string): number {
  const [red = 0, green = 0, blue = 0] = [
    1,
    3,
    5,
  ].map((start) => {
    const channel = Number.parseInt(color.slice(start, start + 2), 16) / 255

    return channel <= 0.040_45
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4
  })

  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

/** WCAG contrast between two `#rrggbb` colours. */
export function contrastOf(left: string, right: string): number {
  const [light = 0, dark = 0] = [
    luminanceOf(left),
    luminanceOf(right),
  ].sort((first, second) => second - first)

  return (light + 0.05) / (dark + 0.05)
}

/** The ink that reads better on the product's colour. */
export function foregroundOn(color: string): string {
  return contrastOf(color, PAPER) >= contrastOf(color, INK) ? PAPER : INK
}

/**
 * The brand a project is born with, from the product's name and colour. The
 * rest of the palette is neutral, and every value is hex: the e-mail layout
 * paints with them, and e-mail clients read neither `oklch()` nor custom
 * properties.
 */
export function brandOf(answers: BrandAnswers) {
  return {
    colors: {
      background: '#F4F4F5',
      border: '#E4E4E7',
      card: PAPER,
      // Holds 4.5:1 on the background as well as on the card.
      muted: '#6B6B74',
      primary: answers.color.toUpperCase(),
      primaryForeground: foregroundOn(answers.color),
      text: INK,
      warningBackground: '#FEF9C3',
      warningBorder: '#FACC15',
      warningText: '#713F12',
    },
    name: answers.product,
  }
}

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
}

const FONT = 'font-family="system-ui, sans-serif" font-weight="700"'

/** The tile in the product's colour with its initial. */
function tileOf(answers: BrandAnswers, top: number): string {
  const [initial = ''] = answers.product.trim().toUpperCase()

  return `<rect width="64" height="64" y="${top}" rx="14" fill="${answers.color.toUpperCase()}" />
  <text x="32" y="${top + 32}" dominant-baseline="central" fill="${foregroundOn(answers.color)}" ${FONT} font-size="38" text-anchor="middle">${escapeXml(initial)}</text>`
}

function renderMark(answers: BrandAnswers): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 64 64">
  ${tileOf(answers, 0)}
</svg>
`
}

function renderLogo(answers: BrandAnswers): string {
  const name = answers.product.trim()
  const wordWidth =
    [
      ...name,
    ].length * 21

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${84 + wordWidth} 68">
  <style>
    .word { fill: ${INK} }
    @media (prefers-color-scheme: dark) {
      .word { fill: #FAFAFA }
    }
  </style>
  ${tileOf(answers, 2)}
  <text class="word" x="80" y="34" dominant-baseline="central" ${FONT} font-size="36" lengthAdjust="spacingAndGlyphs" textLength="${wordWidth}">${escapeXml(name)}</text>
</svg>
`
}

/**
 * The `brand` package — who the product is, in one place, for every side of
 * the repository: its name, its colours and its files. The web apps serve
 * `public/` as their root and read the name and the assets' paths; the theme
 * takes the primary colour from it; the API and the workers dress every
 * e-mail with `emailBrand()`.
 *
 * The data is `src/brand.json`, so the theme's build — plain Node, no
 * TypeScript — reads the very values the apps import.
 */
export function generateBrandFiles(context: {
  brand: BrandAnswers
  features: Features
  devDependencies: Record<string, string>
  scope: string
}): GeneratedFiles {
  const scope = context.scope

  return {
    'biome.jsonc': renderBiomeConfig({
      kind: 'backend',
      nested: true,
      scope,
    }),
    'package.json': renderManifest({
      dependencies: {},
      devDependencies: sortedRecord(context.devDependencies),
      exports: {
        // biome-ignore assist/source/useSortedKeys: export conditions match in order
        '.': {
          types: './dist/index.d.ts',
          development: './src/index.ts',
          import: './dist/index.js',
          default: './dist/index.js',
        },
        './brand.json': './src/brand.json',
      },
      main: './dist/index.js',
      name: `${scope}/brand`,
      private: true,
      scripts: {
        alias: 'tsc-alias -p tsconfig.build.json',
        build: 'tsc -b tsconfig.build.json && tsc-alias -p tsconfig.build.json',
        test: 'vitest run',
        'test:coverage': 'vitest run --coverage',
        typecheck: 'tsc --noEmit',
      },
      sideEffects: false,
      type: 'module',
      types: './dist/index.d.ts',
      version: '0.0.0',
    }),
    'README.md': `# ${scope}/brand

Who the product is, in one place, for every side of the repository. Nothing
outside this package spells the product's name, draws its mark or holds its
colours: a rebrand is this folder, and every app, the theme and every e-mail
follow it.

| What | Where | Read by |
| --- | --- | --- |
| The name and the colours | \`src/brand.json\` | the apps (\`brand.name\`, the page before its styles), the theme's build, the e-mail layout |
| The mark — the symbol on its tile | \`public/${BRAND_MARK}\` | every web app's favicon, the shell's rail, the sign-in header |
| The wordmark | \`public/${BRAND_LOGO}\` | wherever the product introduces itself |

## The web apps

Every web app serves \`public/\` as its root (\`publicDir\` in its
\`vite.config.ts\`), so \`/${BRAND_MARK}\` and \`/${BRAND_LOGO}\` exist
on every app's origin and ship with every build. A screen reads the name and
the paths from here:

\`\`\`tsx
import { brand } from '${scope}/brand'

<Image alt="" src={brand.assets.mark} />
<Typography>{brand.name}</Typography>
\`\`\`

No locale file spells the name either: a sentence that names the product says
\`{brand}\` where its language puts it, and the screen fills it —
\`t('title', { brand: brand.name })\`. The tab's title, \`<name> · <app>\`, is
written into each app's \`index.html\` by its Vite plugin from
\`src/brand.json\`.

## The theme

\`packages/theme\`'s build reads \`src/brand.json\` and writes the light page
from it — \`--primary\` and its foreground, \`--background\`, \`--card\`,
\`--border\`, the text and the muted text — under the theme's own \`theme.css\`,
which still wins where it says otherwise. The page the web draws and the one
an e-mail draws are the same colours, from one value each. Every colour is
also \`--brand-<name>\`, for a theme to reuse.

Before the styles arrive, each app's \`index.html\` already wears
\`colors.background\` (\`colors.text\` on a dark page), and so does the
browser's bar.

## E-mail

Every e-mail opens with the product's name, written, in the brand's colours
(\`emailBrand()\`). Gmail and Outlook render no SVG: to show a logo, export
\`${BRAND_LOGO}\` as a PNG at twice the size it is drawn at, put it in \`public/\`
and give the layout its absolute URL on the sign-in app, which serves the
folder:

\`\`\`ts
brand: {
  ...emailBrand(),
  logo: {
    height: 40,
    url: new URL('/logo.png', config.get('AUTH_APP_URL')).href,
    width: 118,
  },
}
\`\`\`

The colours are hex because e-mail clients read neither \`oklch()\` nor custom
properties.

## A new brand

1. \`src/brand.json\` — the name and the colours;
2. \`public/${BRAND_MARK}\` and \`public/${BRAND_LOGO}\` — the files, same names.
`,
    [`${BRAND_PUBLIC_DIRECTORY}/${BRAND_LOGO}`]: renderLogo(context.brand),
    [`${BRAND_PUBLIC_DIRECTORY}/${BRAND_MARK}`]: renderMark(context.brand),
    'src/brand.constants.ts': `import brandData from '@/brand.json' with { type: 'json' }

export const brand = {
  assets: {
    logo: '/${BRAND_LOGO}',
    mark: '/${BRAND_MARK}',
  },
  colors: brandData.colors,
  name: brandData.name,
} as const
`,
    'src/brand.json': `${JSON.stringify(brandOf(context.brand), null, 2)}\n`,
    'src/email-brand.test.ts': `import { describe, expect, it } from 'vitest'

import { brand } from '@/brand.constants.js'
import { emailBrand } from '@/email-brand.js'

describe('emailBrand', () => {
  it('carries the name and every colour as hex', () => {
    const email = emailBrand()

    expect(email.name).toBe(brand.name)
    expect(Object.values(email.colors)).not.toHaveLength(0)

    for (const colour of Object.values(email.colors)) {
      expect(colour).toMatch(/^#[0-9a-f]{6}$/iu)
    }
  })
})
`,
    'src/email-brand.ts': `import { brand } from '@/brand.constants.js'

/** The brand as the e-mail layout of \`@turystack/nestjs-notifications\` wears it: the name and the colours. */
export function emailBrand() {
  return {
    colors: brand.colors,
    name: brand.name,
  }
}
`,
    'src/index.ts': `export { brand } from '@/brand.constants.js'
export { emailBrand } from '@/email-brand.js'
`,
    'tsconfig.build.json': `${JSON.stringify(
      {
        compilerOptions: {
          composite: true,
          tsBuildInfoFile: './dist/.tsbuildinfo',
        },
        exclude: [
          'node_modules',
          'dist',
          '**/*.test.ts',
        ],
        extends: './tsconfig.json',
      },
      null,
      2,
    )}\n`,
    'tsconfig.json': `${JSON.stringify(
      {
        compilerOptions: {
          declaration: true,
          declarationMap: true,
          outDir: './dist',
          paths: {
            '@/*': [
              './src/*',
            ],
          },
          // The data is \`src/brand.json\`, imported by the constants and
          // emitted beside them.
          resolveJsonModule: true,
          rootDir: './src',
        },
        exclude: [
          'node_modules',
          'dist',
        ],
        extends: '@turystack/backend-config/tsconfig.api.json',
        include: [
          'src/**/*.ts',
          'src/**/*.json',
        ],
      },
      null,
      2,
    )}\n`,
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
