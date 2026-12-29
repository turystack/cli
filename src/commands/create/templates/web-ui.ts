import { renderBiomeConfig } from '../../../workspace/biome.js'
import type { GeneratedFiles } from '../../../workspace/fs.js'
import { workspaceScope } from '../../../workspace/names.js'
import { renderManifest, sortedRecord } from './tsconfig.js'

// turystack-proof:pattern-data — this file emits the web-ui package as source text.

/**
 * The package's test run: the frontend preset in jsdom — its coverage scope
 * from `@turystack/config` — a clean slate of mocks and stubs before each
 * case, and the package's own setup at its root.
 */
const WEB_UI_VITEST_CONFIG = `import react from '@vitejs/plugin-react'
import { web } from '@turystack/frontend-config/vitest'

export default web({
  include: [
    'src/**/*.test.ts',
    'src/**/*.test.tsx',
  ],
  mockReset: true,
  plugins: [
    react(),
  ],
  restoreMocks: true,
  setupFiles: [
    './vitest.setup.ts',
  ],
  unstubEnvs: true,
  unstubGlobals: true,
})
`

/**
 * Runs before every spec: the axe matchers, browser storage emptied — the
 * chosen locale lives there — the last case's toasts dismissed, and the \`matchMedia\` jsdom lacks, which React
 * Web's toaster asks for the colour scheme.
 */
export function renderComponentTestSetup(harness: {
  configuration: string
  imports: string
  /** What the configuration takes of `@turystack/react-ui`. */
  pieces?: string[]
}): string {
  const pieces = [
    ...(harness.pieces ?? []),
    'toast',
  ]

  return `import type { AxeMatchers } from 'vitest-axe/matchers'
import * as matchers from 'vitest-axe/matchers'
import { ${pieces.join(', ')} } from '@turystack/react-ui'
import { beforeEach, expect } from 'vitest'
${harness.imports}
expect.extend(matchers)

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  // A toast outlives the case that raised it.
  toast.dismiss()
})

function ignore() {
  return undefined
}

window.matchMedia = (query: string): MediaQueryList => ({
  addEventListener: ignore,
  addListener: ignore,
  dispatchEvent: () => false,
  matches: false,
  media: query,
  onchange: null,
  removeEventListener: ignore,
  removeListener: ignore,
})

// Every spec mounts through the one harness, \`@turystack/react-testing\`,
// told once what this package renders with: its messages and what is its own.
${harness.configuration}

declare module 'vitest' {
  interface Assertion extends AxeMatchers {}
  interface AsymmetricMatchersContaining extends AxeMatchers {}
}
`
}

export type WebUiContext = {
  dependencies: Record<string, string>
  devDependencies: Record<string, string>
  peerDependencies: Record<string, string>
  project: string
  /** Extra source files, keyed by their path in the package. */
  sources?: GeneratedFiles
}

/**
 * The `web-ui` package — what every web app of this repository renders the
 * same way: the application shell, the person's own account (name, zone,
 * password, contact, sessions, the account menu), the language switch, a
 * read's failure, and the pure functions and constants they share.
 *
 * Nothing in it asks the API anything. A piece takes its data as props and
 * hands each write back as an event that returns a promise; the app reads
 * and writes through its own SDK, and registers that SDK's types
 * (\`Register\`). The \`./client\` entry reads the stage's
 * \`/config.json\`, before the first render. Built like \`oauth-clients\` —
 * \`dist\` for \`tsc\` and a build, the source through the \`development\`
 * condition for Vite and Vitest.
 */
export function generateWebUiFiles(context: WebUiContext): GeneratedFiles {
  const scope = workspaceScope(context.project)

  return {
    'biome.jsonc': renderBiomeConfig({
      kind: 'frontend',
      nested: true,
      scope,
    }),
    'package.json': renderManifest({
      dependencies: sortedRecord(context.dependencies),
      devDependencies: sortedRecord(context.devDependencies),
      exports: {
        // biome-ignore assist/source/useSortedKeys: export conditions match in order
        '.': {
          types: './dist/index.d.ts',
          development: './src/index.ts',
          import: './dist/index.js',
          default: './dist/index.js',
        },
        // Apart from the pieces: an app reads it before it renders any.
        // biome-ignore assist/source/useSortedKeys: export conditions match in order
        './client': {
          types: './dist/client/index.d.ts',
          development: './src/client/index.ts',
          import: './dist/client/index.js',
          default: './dist/client/index.js',
        },
        // Only for specs: no app bundles it.
        // biome-ignore assist/source/useSortedKeys: export conditions match in order
        './testing': {
          types: './dist/testing/index.d.ts',
          development: './src/testing/index.ts',
          import: './dist/testing/index.js',
          default: './dist/testing/index.js',
        },
      },
      main: './dist/index.js',
      name: `${scope}/web-ui`,
      peerDependencies: sortedRecord(context.peerDependencies),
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
    'README.md': `# ${scope}/web-ui

What every web application of this repository renders the same way — the
shell its pages sit in (\`ApplicationShell\`), the person's own account, the
language switch, a read's failure — written once, against no audience in
particular.

Nothing here asks the API anything. A piece takes its data as props and hands
each write back as an event that returns a promise; it shows the write
pending, and its refusal, from that promise. The app reads and writes through
its own SDK:

\`\`\`tsx
// apps/<app>/src/features/account/…
const profile = useGetProfile()
const avatarUpload = useUserAvatarUpload()
const updateProfile = useUserProfileUpdate()

<UserDetailsCard avatarUpload={avatarUpload} onUpdateProfile={updateProfile} profile={profile.data} />
\`\`\`

The types are the app's, registered once — a profile missing a field a piece
reads fails the app's \`tsc\`:

\`\`\`ts
declare module '${scope}/web-ui' {
  interface Register {
    profile: Profile
    session: Session
  }
}
\`\`\`

\`${scope}/web-ui/client\` is \`loadSiteConfig\`, which reads the stage's
\`/config.json\` before the first render. \`${scope}/web-ui/testing\` is what
answers an app's SDK in its specs: \`answerWith\`, over the real client.

The design is not here: it is \`${scope}/theme\`; who the product is — its
name, its mark — is \`${scope}/brand\`.
`,
    'tsconfig.build.json': `${JSON.stringify(
      {
        compilerOptions: {
          allowImportingTsExtensions: false,
          composite: true,
          declaration: true,
          declarationMap: true,
          noEmit: false,
          outDir: './dist',
          rootDir: './src',
          tsBuildInfoFile: './dist/.tsbuildinfo',
        },
        exclude: [
          'node_modules',
          'dist',
          '**/*.test.ts',
          '**/*.test.tsx',
          'src/support/test',
        ],
        extends: './tsconfig.json',
        // The setup at the root runs the specs; it is no part of the build.
        include: [
          'src/**/*.ts',
          'src/**/*.tsx',
        ],
        // The shell reads the product's name and mark from the brand package:
        // \`tsc -b\` builds its declarations first.
        references: [
          {
            path: '../brand/tsconfig.build.json',
          },
        ],
      },
      null,
      2,
    )}\n`,
    'tsconfig.json': `${JSON.stringify(
      {
        compilerOptions: {
          paths: {
            '@/*': [
              './src/*',
            ],
          },
        },
        exclude: [
          'node_modules',
          'dist',
        ],
        extends: '@turystack/frontend-config/tsconfig.web.json',
        include: [
          'src/**/*.ts',
          'src/**/*.tsx',
          'vitest.setup.ts',
        ],
      },
      null,
      2,
    )}\n`,
    'vitest.config.ts': WEB_UI_VITEST_CONFIG,
    'vitest.setup.ts': renderComponentTestSetup({
      configuration: `configureTestHarness({
  catalog: testCatalog,
  denialCodes: IAM_DENIAL_CODES,
  messages,
})`,
      imports: `import { configureTestHarness } from '@turystack/react-testing'

import { IAM_DENIAL_CODES } from '@/support/iam-denial-codes/iam-denial-codes.constants.js'
import { messages, testCatalog } from '@/support/test/messages.js'
`,
    }),
    ...context.sources,
  }
}
