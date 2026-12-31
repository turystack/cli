import { spawnSync } from 'node:child_process'
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { afterAll, afterEach, describe, expect, it, vi } from 'vitest'

import { devUrl } from '../../../workspace/portless.js'
import { DEFAULT_FEATURES, featuresOf } from '../questions/features.js'
import { generateBlueprintFiles } from './blueprint.js'

const files = generateBlueprintFiles({
  apiUrl: 'http://localhost:3000',
  blueprintPassword: 'codigo-42',
  devDependencies: {
    '@turystack/frontend-config': 'link:../../../frontend-config',
  },
  features: DEFAULT_FEATURES,
  project: 'agenda-facil',
  sessionSecret: 'segredo-de-teste-com-mais-de-32-caracteres-0123',
})

describe('the blueprint app', () => {
  it('ships the app, the content tabs and the page skeletons', () => {
    for (const file of [
      'package.json',
      'next.config.mjs',
      'src/proxy.ts',
      'src/app/sign-in/code-input.tsx',
      'scripts/docs-sync.ts',
      'scripts/new.ts',
      'scripts/check-unfilled.ts',
      'content/_meta.ts',
      'content/overview/index.mdx',
      'content/overview/decisions.mdx',
      'content/domains/iam/invitation.mdx',
      'content/data-modelling/iam/invitation.mdx',
      'content/api-reference/index.mdx',
      'content/events/index.mdx',
      'templates/domain/entity.mdx',
    ]) {
      expect(files[file], file).toBeDefined()
    }
  })

  it('names the console and the backoffice, and no customer audience', () => {
    expect(files['content/overview/index.mdx']).toContain(
      '| `console` | A organização e a equipe dela | Uma organização |',
    )
    expect(files['content/overview/index.mdx']).not.toContain('`customer`')
    expect(files['content/api-reference/_meta.ts']).not.toContain('customer')
  })

  /**
   * The API Reference and the Events tab are what `pnpm api:generate` writes
   * from the contract: an example spec would show routes and events the
   * project does not have.
   */
  it('ships no example spec, API page or event page: api:generate writes the real ones', () => {
    const generated = Object.keys(files).filter(
      (name) =>
        name.startsWith('public/openapi/') ||
        name.startsWith('public/asyncapi/') ||
        name === 'public/api-reference.json' ||
        /^content\/api-reference\/[^/]+\//u.test(name) ||
        /^content\/events\/[^/]+\//u.test(name),
    )

    expect(generated).toEqual([])
    expect(files['content/events/index.mdx']).toContain(
      '{/* docs:sync events — início */}',
    )
    expect(files['content/events/index.mdx']).toContain(
      '{/* docs:sync events — fim */}',
    )
  })

  it('names the project everywhere the template said __PROJECT', () => {
    const leftovers = Object.entries(files)
      .filter(([, contents]) =>
        /__(?:PROJECT|PROJECT_TITLE|SCOPE|API_URL)__/u.test(contents),
      )
      .map(([name]) => name)

    expect(leftovers).toEqual([])
    expect(files['src/lib/project.ts']).toContain(
      "PROJECT_SLUG = 'agenda-facil'",
    )
  })

  it('keeps the tokens its own scaffold replaces', () => {
    expect(files['templates/domain/entity.mdx']).toContain('__ENTITY__')
    expect(files['templates/domain/index.mdx']).toContain('__PREFIX__')
  })

  it('carries nothing of the sample project it was drawn from', () => {
    const named = Object.entries(files)
      .filter(([, contents]) => /acme/iu.test(contents))
      .map(([name]) => name)

    expect(named).toEqual([])
  })

  it('is a workspace package behind portless, linked to the frontend config', () => {
    const manifest = JSON.parse(files['package.json'] ?? '{}') as {
      devDependencies: Record<string, string>
      name: string
      pnpm?: unknown
      portless: unknown
      scripts: Record<string, string>
    }

    expect(manifest.name).toBe('@agenda-facil/blueprint')
    expect(manifest.scripts.dev).toBe(
      'PORTLESS_STATE_DIR=$HOME/.portless-1356 PORTLESS_PORT=1356 PORTLESS_HTTPS=0 portless',
    )
    // Loopback only: next dev binds every interface by default, and the
    // Design is this machine's, not the network's.
    expect(manifest.scripts['dev:app']).toBe('next dev -H 127.0.0.1')
    expect(manifest.portless).toEqual({
      name: 'blueprint.agenda-facil',
      script: 'dev:app',
    })
    expect(manifest.devDependencies['@turystack/frontend-config']).toBe(
      'link:../../../frontend-config',
    )
    // pnpm reads overrides only at the root; the generator puts them there.
    expect(manifest.pnpm).toBeUndefined()
  })

  it('is a nested Biome config under the root one', () => {
    expect(files['biome.jsonc']).toContain('"root": false')
  })

  it('writes the access code into a git-ignored .env', () => {
    expect(files['.env']).toContain('BLUEPRINT_PASSWORD=codigo-42\n')
    expect(files['.env']).toContain(
      'BLUEPRINT_SESSION_SECRET=segredo-de-teste-com-mais-de-32-caracteres-0123\n',
    )
    expect(files['.gitignore']).toContain('.env')
    expect(files.gitignore).toBeUndefined()
  })

  /** What the project was born doing is written; what the product does is the bootstrap's to write. */
  it('marks as not yet decided the pages about the product, and none about what ships ready', () => {
    const marked = Object.entries(files)
      .filter(
        ([name, contents]) =>
          name.startsWith('content/') &&
          contents.includes('{/* turystack:unfilled */}'),
      )
      .map(([name]) => name)

    expect(marked).toEqual(
      expect.arrayContaining([
        'content/overview/index.mdx',
        'content/overview/decisions.mdx',
        'content/domains/index.mdx',
        'content/schedulers/index.mdx',
      ]),
    )
    expect(
      marked.filter((name) =>
        /^content\/(?:data-modelling|domains\/(?:iam|audit))\//u.test(name),
      ),
    ).toEqual([])
  })

  it('writes frontmatter YAML can read, placeholders included', () => {
    // `description: preencher: x` is a nested mapping to YAML, and Nextra
    // fails the whole build on it.
    const broken = Object.entries(files)
      .filter(([name]) => name.endsWith('.mdx'))
      .flatMap(([name, contents]) =>
        (contents.match(/^---\n([\s\S]*?)\n---/u)?.[1] ?? '')
          .split('\n')
          .filter((line) => /^\w+: [^"'].*: /u.test(line))
          .map((line) => `${name}: ${line}`),
      )

    expect(broken).toEqual([])
  })

  it('names domains and entities for people in the sidebar', () => {
    expect(files['content/domains/_meta.ts']).toContain("iam: 'IAM',")
    expect(files['content/data-modelling/iam/_meta.ts']).toContain(
      "invitation: 'Invitation',",
    )
  })

  /**
   * The examples are of what every project has. A provider, a domain or an
   * event it was not born with would be read as a fact.
   */
  it('documents only what the project has: no billing, no provider, the events it publishes', () => {
    const docs = Object.entries(files).filter(([name]) =>
      name.startsWith('content/'),
    )
    const foreign = docs
      .filter(([name, contents]) =>
        /billing|stripe|resend\b|iam\.member_invited/iu.test(
          `${name}\n${contents}`,
        ),
      )
      .map(([name]) => name)

    expect(foreign).toEqual([])
    for (const event of [
      'created',
      'renewed',
      'revoked',
      'claimed',
    ]) {
      expect(files['content/domains/iam/invitation.mdx']).toContain(
        `iam.invitation_${event}`,
      )
    }
  })

  it('names no organization where the project has none', () => {
    const without = generateBlueprintFiles({
      apiUrl: 'http://localhost:3000',
      blueprintPassword: 'codigo-42',
      devDependencies: {},
      features: new Set(
        [
          ...DEFAULT_FEATURES,
        ].filter(
          (feature) =>
            // The history names every write of the API, the organization's included.
            feature !== 'audit' && feature !== 'company',
        ),
      ),
      project: 'agenda-facil',
      sessionSecret: 'segredo-de-teste-com-mais-de-32-caracteres-0123',
    })
    const named = Object.entries(without)
      .filter(
        ([name, contents]) =>
          name.startsWith('content/') &&
          /organiza[cç]/iu.test(`${name}\n${contents}`),
      )
      .map(([name]) => name)

    expect(named).toEqual([])
    // The tables of who signs in are there all the same.
    expect(without['content/data-modelling/_meta.ts']).toContain("iam: 'IAM',")
    expect(without['content/data-modelling/iam/user.mdx']).toBeDefined()
    expect(
      Object.entries(without)
        .filter(([, contents]) =>
          /turystack:(?:file-if|if|else|end)\b/u.test(contents),
        )
        .map(([name]) => name),
    ).toEqual([])
  })

  /** DOC-18 and DOC-19: what a reader takes in at a glance. */
  it('keeps every page short: six words a description, 140 characters a paragraph, 90 a cell', () => {
    const visible = (text: string) =>
      text
        .replace(/<details>[\s\S]*?<\/details>/gu, '')
        .replace(/\[([^\]]*)\]\([^)]*\)/gu, '$1')
        .replace(/[`*]/gu, '')
        .trim()
    const long = Object.entries(files)
      .filter(([name]) => name.startsWith('content/') && name.endsWith('.mdx'))
      .flatMap(([name, contents]) => {
        const description =
          /^description: "?(.*?)"?$/mu.exec(contents)?.[1] ?? ''
        const body = contents
          .replace(/^---\n[\s\S]*?\n---/u, '')
          .replace(/```[\s\S]*?```/gu, '')
          .replace(/<Mermaid[\s\S]*?`\} \/>/gu, '')
          .replace(/<details>\n[\s\S]*?<\/details>/gu, '')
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
        const wordy =
          !description.startsWith('preencher') &&
          description.split(' ').length > 6

        return [
          ...cells,
          ...paragraphs,
          ...(wordy
            ? [
                description,
              ]
            : []),
        ].map((text) => `${name}: ${text}`)
      })

    expect(long).toEqual([])
  })

  it('keeps the overview to what the product is, without an out-of-scope list', () => {
    expect(files['content/overview/index.mdx']).not.toContain('Fora do escopo')
  })

  /**
   * Item 30: each term is defined and lists the words it replaces on an
   * `Evitar:` line, which `gate:docs-glossary` reads (DOC-13).
   */
  it('writes the glossary as terms with the words to avoid, flat while it is short', () => {
    const overview = files['content/overview/index.mdx'] ?? ''
    const glossary = overview.slice(overview.indexOf('## Glossário'))

    expect(overview).not.toContain('| Termo | Significado | Não é |')
    expect(glossary).not.toContain('### ')
    expect(glossary).toMatch(/^\*\*Organização\*\* — .+\.$/mu)
    expect(glossary).toContain('\nEvitar: empresa, tenant.\n')
    expect(
      Object.entries(files)
        .filter(([name]) => name.endsWith('.mdx'))
        .filter(([, contents]) =>
          /(?<![\p{L}_])empresa(?![\p{L}_])/iu.test(contents),
        )
        .map(([name]) => name),
    ).toEqual([
      'content/overview/index.mdx',
    ])
  })

  it('records architecture decisions on a "Decisões" page of the Overview, D-n first', () => {
    const decisions = files['content/overview/decisions.mdx'] ?? ''

    expect(files['content/overview/_meta.ts']).toContain(
      "  decisions: 'Decisões',",
    )
    expect(decisions).toContain('title: Decisões')
    expect(decisions).toMatch(/^## D-1 — /mu)
    expect(decisions).toContain('**Status:** proposta.')
    expect(decisions).toContain('{/* turystack:unfilled */}')
    expect(files['content/overview/index.mdx']).toContain(
      '[Decisões](/overview/decisions)',
    )
  })

  it('records the Redis the answers approved, and none without it', () => {
    const page = 'content/overview/decisions.mdx'
    const withRedis = generateBlueprintFiles({
      apiUrl: 'http://localhost:3000',
      blueprintPassword: 'codigo-42',
      devDependencies: {},
      features: featuresOf({
        idempotency_store: 'redis',
      }),
      project: 'agenda-facil',
      sessionSecret: 'segredo-de-teste-com-mais-de-32-caracteres-0123',
    })

    expect(withRedis[page]).toMatch(/^\*\*Infraestrutura:\*\* Redis$/mu)
    expect(withRedis[page]).toContain('**Status:** aceita.')
    expect(files[page]).not.toMatch(/Redis|D-2/u)
  })

  it('records the WhatsApp and the realtime of the notices, numbered in sequence', () => {
    const page = 'content/overview/decisions.mdx'
    const decided = generateBlueprintFiles({
      apiUrl: 'http://localhost:3000',
      blueprintPassword: 'codigo-42',
      devDependencies: {},
      features: featuresOf({
        channels: [
          'in_app',
          'realtime',
          'whatsapp',
        ],
        contact: 'both',
        idempotency_store: 'redis',
        phone_code: 'none',
      }),
      project: 'agenda-facil',
      sessionSecret: 'segredo-de-teste-com-mais-de-32-caracteres-0123',
    })[page]

    expect(decided?.match(/^## D-\d+ — .+$/gmu)?.slice(1)).toEqual([
      '## D-2 — Redis para as chaves de idempotência',
      '## D-3 — WhatsApp para os avisos',
      '## D-4 — Tempo real pelo AWS AppSync Events',
    ])
    expect(decided).toMatch(/^\*\*Infraestrutura:\*\* WhatsApp$/mu)
    expect(decided).toMatch(/^\*\*Infraestrutura:\*\* Realtime$/mu)
  })

  it('gives every domain page what it decided not to do, apart from what lives elsewhere', () => {
    for (const page of [
      'content/domains/iam/index.mdx',
      'templates/domain/index.mdx',
    ]) {
      const contents = files[page] ?? ''

      expect(contents, page).toContain('## Fica fora')
      expect(contents, page).toContain(
        '## Fora do escopo\n\n| Assunto | Por quê |',
      )
      expect(contents.indexOf('## Fora do escopo'), page).toBeLessThan(
        contents.indexOf('## Entities'),
      )
    }
  })

  it('reads the board of the repository, one file a task, and ships none of its own', () => {
    expect(files['src/lib/board.ts']).toContain("join(REPOSITORY, '.board')")
    expect(files['src/lib/board.ts']).not.toContain('public/board')
    // The published build takes the evidence and the reports along.
    expect(files['next.config.mjs']).toContain("'../.board/evidence/**/*'")
    expect(files['next.config.mjs']).toContain("'../.board/reports/**/*'")
    expect(files['src/app/(standalone)/board/page.tsx']).toContain('<Board />')
    expect(files['content/board/index.mdx']).toBeUndefined()
  })

  it('wears the brand of the project: its name, its mark and the colours of the theme', () => {
    const manifest = JSON.parse(files['package.json'] ?? '{}') as {
      dependencies: Record<string, string>
    }

    expect(manifest.dependencies['@agenda-facil/brand']).toBe('workspace:*')
    expect(manifest.dependencies['@agenda-facil/theme']).toBe('workspace:*')
    expect(files['src/lib/project.ts']).toContain(
      "import brand from '@agenda-facil/brand/brand.json'",
    )
    expect(files['src/lib/project.ts']).toContain('PROJECT_NAME = brand.name')
    expect(files['src/lib/brand.ts']).toContain(
      "from '../../../packages/brand/public/mark.svg'",
    )
    expect(files['src/app/layout.tsx']).toContain('icon: BRAND_MARK.src')
    expect(files['src/app/global.css']).toContain(
      "@import '@agenda-facil/theme/web'",
    )
    // A token the theme already holds is never written again here.
    expect(files['src/app/global.css']).not.toMatch(
      /^ {2}--(?:background|foreground|primary|border|radius):/mu,
    )
    expect(files['src/app/(standalone)/brand/page.tsx']).toContain(
      '<BrandSystem />',
    )
  })

  it('keeps the board out of the tabs: Webhooks is the last one', () => {
    const meta = files['content/_meta.ts'] ?? ''
    const tabs = [
      ...meta.matchAll(
        /^ {2}'?([\w-]+)'?: \{\n {4}title: '([^']+)',\n {4}type: 'page'/gmu,
      ),
    ].map((match) => match[2])

    expect(tabs.at(-1)).toBe('Webhooks')
    expect(tabs).not.toContain('Board')
  })

  it('opens on a page with a door to the docs, the board, the brand and the local Design', () => {
    const home = files['src/app/(standalone)/page.tsx'] ?? ''
    const doors = [
      "href={DOCS_TABS[0]?.href ?? '/overview'}",
      '{...BOARD_LINK}',
      '{...BRAND_LINK}',
      '{...DESIGN_LINK}',
    ].map((door) => home.indexOf(door))

    expect(doors).not.toContain(-1)
    expect(doors).toEqual(doors.toSorted((a, b) => a - b))
    // Off outside `next dev`, yet in sight.
    expect(home).toMatch(/local=\{\{\s*enabled: designEnabled,\s*\}\}/u)

    const signIn = files['src/app/sign-in/page.tsx'] ?? ''

    // The sign-in grid lists Design only where it answers.
    expect(signIn).toContain('const designEnabled = isDesignEnabled()')
    expect(signIn).toMatch(
      /\.\.\.\(designEnabled\s*\?\s*\[\s*DESIGN_LINK,\s*\]\s*:\s*\[\]\)/u,
    )
    expect(files['next.config.mjs']).not.toContain('redirects')
  })

  /**
   * The Next dev indicator (the "N" badge) sits over the Design's frame and
   * the docs: it stays off for good, in the config Next actually reads.
   */
  it('mounts the theme provider once, in the root layout, so moving into the docs never renders its script on the client', () => {
    const providers = Object.entries(files)
      .filter(
        ([name, contents]) =>
          name.endsWith('.tsx') && contents.includes('<ThemeProvider'),
      )
      .map(([name]) => name)

    expect(providers).toEqual([
      'src/app/layout.tsx',
    ])
  })

  it('keys each breadcrumb step by route and name, since a folder and its index page share a route', () => {
    expect(files['src/components/docs-breadcrumb.tsx']).toContain(
      'key={`$' + "{item.route ?? ''}:$" + '{item.name}`}',
    )
  })

  it('never shows the Next dev indicator over the blueprint', () => {
    expect(files['next.config.mjs']).toMatch(
      /withNextra\(\{[\s\S]*\n\s*devIndicators: false,[\s\S]*\}\)/u,
    )
  })

  it('rebuilds the search index from scratch, so no deleted page stays findable', () => {
    const manifest = JSON.parse(files['package.json'] ?? '{}') as {
      scripts: Record<string, string>
    }

    expect(manifest.scripts['search:index']).toBe('tsx scripts/search-index.ts')
    expect(files['scripts/search-index.ts']).toMatch(/rmSync\(OUTPUT, \{/u)
  })

  /** A project's API is hundreds of pages: neither the build nor each page carries them. */
  it('stays light: the menu lives outside the pages and the reference is built on access', () => {
    expect(files['src/app/docs-menu.json/route.ts']).toBeDefined()
    expect(files['src/app/(docs)/layout.tsx']).toContain('DocsFrame')
    expect(files['src/app/(docs)/[...mdxPath]/page.tsx']).toContain(
      'isReferencePage',
    )
  })
})

type DesignApp = {
  name: string
  url: string
}

/** `rootDir` keeps the template out of this build, so the shape is spelled here. */
type DesignLibrary = {
  isDesignEnabled: () => boolean
  listDesignApps: (workingDirectory: string) => DesignApp[]
  pickDesignApp: (
    apps: DesignApp[],
    wanted?: string | string[],
  ) => DesignApp | undefined
  pickDesignSession: (wanted?: string | string[]) => 'flow' | 'mocked'
}

type DesignPageLibrary = {
  DESIGN_PAGE_MESSAGE: string
  entryOf: (
    app: DesignApp,
    apps: DesignApp[],
    session: 'flow' | 'mocked',
  ) => string
  currentPage: (
    contract: unknown,
    entry: string,
    reported?: string,
  ) => {
    operations: unknown[]
    path?: string
    url: string
  }
  reportedPage: (data: unknown, origin: string) => string | undefined
}

describe('the Design page', () => {
  const page = files['src/app/(standalone)/design/page.tsx'] ?? ''
  const client = files['src/components/design.tsx'] ?? ''
  const css = files['src/app/blueprint.css'] ?? ''

  it('is a page of its own, outside the tabs, that talks to the mock of the project', () => {
    expect(page).toContain('<Design')
    expect(files['content/design/index.mdx']).toBeUndefined()
    expect(files['content/_meta.ts']).not.toContain('Design')
    expect(files['src/lib/docs-tabs.ts']).toContain("href: '/design'")
    expect(files['src/lib/project.ts']).toContain(
      "DESIGN_API_URL = 'http://localhost:3000'",
    )
    // The client bundle reads no `node:` module: the Design's server lib stays on the server.
    expect(client).not.toContain("from '@/lib/design'")
    expect(client).toContain('DESIGN_API_URL}/__design`')
    expect(client).toContain('DESIGN_API_URL}/__design/')
  })

  /**
   * Item 13: the scenario is set on one operation of the open page, and
   * changing it reloads the app where it is, never at its root.
   */
  it('lists the operations of the open page and the others of the app, each with its scenarios', () => {
    const scenarios = files['src/components/design-scenarios.tsx'] ?? ''

    expect(client).toContain('<DesignScenarios')
    expect(client).toContain('catalogue={shown ? catalogues[shown]')
    expect(scenarios).toContain('This page')
    expect(scenarios).toMatch(/orderScenarios\(scenarios\)\.map\(/u)
  })

  it('reloads each app on its current page, and keeps it there while the contract is down', () => {
    expect(client).toContain('currentPage(')
    // No remount by `key`: that is what sent the iframe back to its root.
    expect(client).not.toMatch(/key=\{`\$\{app\.name\}:/u)
    // The frames hang on the app having started, never on the contract answering.
    expect(client).toMatch(
      /\{started && app \? \(\s*<div className="docs-design__stage">/u,
    )
    expect(client).toContain('className="docs-design__offline"')
  })

  it('mounts one iframe per app once and only switches which one shows', () => {
    expect(client).toMatch(/mounted\.map\(\(name\) =>/u)
    expect(client).toMatch(/<iframe[^>]*data-active=\{name === app\.name/su)
    expect(client).toMatch(/<iframe[^>]*key=\{name\}/su)
    expect(css).toMatch(
      /\.docs-design__frame \{[^}]*position: absolute;[^}]*visibility: hidden;/su,
    )
    expect(css).toMatch(
      /\.docs-design__frame\[data-active\]\[data-loaded\] \{\s*visibility: visible;/u,
    )
    // While an app loads, the theme's background and an indicator: never white.
    expect(css).toMatch(
      /\.docs-design__loading \{[^}]*background: var\(--background\);/su,
    )
    expect(client).toContain('className="docs-design__spinner"')
  })

  it('answers 404 before reading anything when it is not local', () => {
    const guard = page.indexOf(
      'const designEnabled = isDesignEnabled()\n  if (!designEnabled) {\n    notFound()',
    )

    expect(guard).toBeGreaterThan(-1)
    expect(guard).toBeLessThan(page.indexOf('listDesignApps()'))
    expect(guard).toBeLessThan(page.indexOf('await searchParams'))
  })

  it('tells the person to run the Design when the contract is offline', () => {
    expect(client).toContain('<code>pnpm design</code>')
  })

  describe('as generated, on a real folder', () => {
    const root = mkdtempSync(join(tmpdir(), 'turystack-blueprint-design-'))

    function touch(path: string, contents = '') {
      mkdirSync(dirname(join(root, path)), {
        recursive: true,
      })
      writeFileSync(join(root, path), contents)
    }

    touch('src/lib/design.ts', files['src/lib/design.ts'])
    touch('src/lib/design-page.ts', files['src/lib/design-page.ts'])
    touch('src/lib/project.ts', files['src/lib/project.ts'])
    touch(
      'node_modules/@agenda-facil/brand/brand.json',
      JSON.stringify({
        name: 'Agenda Fácil',
      }),
    )
    touch('blueprint/next.config.mjs')
    touch('apps/api/nest-cli.json')
    touch('apps/auth/vite.config.ts')
    touch('apps/console/vite.config.ts')
    touch('apps/partners/vite.config.mts')
    touch('apps/README.md')

    const load = () =>
      import(join(root, 'src/lib/design.ts')) as Promise<DesignLibrary>
    const blueprintDirectory = join(root, 'blueprint')

    afterEach(() => {
      vi.unstubAllEnvs()
    })

    afterAll(() => {
      rmSync(root, {
        force: true,
        recursive: true,
      })
    })

    it('exists only under next dev', async () => {
      const { isDesignEnabled } = await load()

      for (const [environment, enabled] of [
        [
          'development',
          true,
        ],
        [
          'production',
          false,
        ],
        [
          'test',
          false,
        ],
      ] as const) {
        vi.stubEnv('NODE_ENV', environment)
        expect(isDesignEnabled(), environment).toBe(enabled)
      }
    })

    it('lists every app with a vite config, at its portless URL', async () => {
      const { listDesignApps } = await load()

      expect(listDesignApps(blueprintDirectory)).toEqual([
        {
          name: 'auth',
          url: `${devUrl('auth', 'agenda-facil')}/?transaction_id=design`,
        },
        {
          name: 'console',
          url: `${devUrl('console', 'agenda-facil')}/`,
        },
        {
          name: 'partners',
          url: `${devUrl('partners', 'agenda-facil')}/`,
        },
      ])
    })

    // Roadmap 33 item 5: per app, the Design opens with the mocked session or through the sign-in.
    it('opens an app through the sign-in in flow, and straight in otherwise', async () => {
      const { listDesignApps, pickDesignSession } = await load()
      const { entryOf } = await loadPage()
      const apps = listDesignApps(blueprintDirectory)
      const consoleApp = apps.find((app) => app.name === 'console')
      const auth = apps.find((app) => app.name === 'auth')

      expect(consoleApp && entryOf(consoleApp, apps, 'mocked')).toBe(
        consoleApp?.url,
      )
      expect(consoleApp && entryOf(consoleApp, apps, 'flow')).toBe(auth?.url)
      expect(auth && entryOf(auth, apps, 'flow')).toBe(auth?.url)
      expect(pickDesignSession('flow')).toBe('flow')
      expect(
        pickDesignSession([
          'flow',
        ]),
      ).toBe('mocked')
      expect(pickDesignSession()).toBe('mocked')
    })

    it('honours ?app=, then falls back to console, then to the first app', async () => {
      const { listDesignApps, pickDesignApp } = await load()
      const apps = listDesignApps(blueprintDirectory)

      expect(pickDesignApp(apps, 'partners')?.name).toBe('partners')
      expect(pickDesignApp(apps, 'nope')?.name).toBe('console')
      expect(pickDesignApp(apps)?.name).toBe('console')
      expect(
        pickDesignApp(apps, [
          'auth',
          'partners',
        ])?.name,
      ).toBe('console')
      expect(
        pickDesignApp(apps.filter(({ name }) => name !== 'console'))?.name,
      ).toBe('auth')
      expect(pickDesignApp([])).toBeUndefined()
    })

    const loadPage = () =>
      import(join(root, 'src/lib/design-page.ts')) as Promise<DesignPageLibrary>
    const consoleEntry = `${devUrl('console', 'agenda-facil')}/`
    const members = {
      method: 'GET',
      operationId: 'console.listMembers',
      path: '/api/v1/console/members',
      scenario: 'empty',
      scenarios: [
        'default',
        'empty',
      ],
      summary: 'List the members',
    }
    const contract = {
      active: {
        'console.listMembers': 'empty',
      },
      apps: [
        {
          origin: new URL(consoleEntry).origin,
          page: '/settings/members',
          pages: [
            {
              operations: [
                members,
              ],
              path: '/settings/members',
              url: `${consoleEntry}settings/members?q=ana`,
            },
            {
              operations: [],
              path: '/profile',
              url: `${consoleEntry}profile`,
            },
          ],
        },
      ],
      audiences: [
        'console',
      ],
      routes: 1,
      title: 'Agenda Facil',
    }

    it('opens an app on the page the mock last saw it on, with its operations', async () => {
      const { currentPage } = await loadPage()

      expect(currentPage(contract, consoleEntry)).toEqual({
        operations: [
          members,
        ],
        path: '/settings/members',
        url: `${consoleEntry}settings/members?q=ana`,
      })
    })

    it('prefers the page the app reported, and falls back to its entry', async () => {
      const { currentPage } = await loadPage()

      expect(
        currentPage(contract, consoleEntry, `${consoleEntry}profile`),
      ).toEqual({
        operations: [],
        path: '/profile',
        url: `${consoleEntry}profile`,
      })
      expect(
        currentPage(
          contract,
          `${devUrl('auth', 'agenda-facil')}/?transaction_id=design`,
        ),
      ).toEqual({
        operations: [],
        path: undefined,
        url: `${devUrl('auth', 'agenda-facil')}/?transaction_id=design`,
      })
      expect(currentPage(null, consoleEntry).url).toBe(consoleEntry)
    })

    it('takes a navigation report only from the app it names', async () => {
      const { DESIGN_PAGE_MESSAGE, reportedPage } = await loadPage()
      const origin = new URL(consoleEntry).origin

      expect(
        reportedPage(
          {
            type: DESIGN_PAGE_MESSAGE,
            url: `${consoleEntry}profile`,
          },
          origin,
        ),
      ).toBe(`${consoleEntry}profile`)

      for (const data of [
        {
          type: DESIGN_PAGE_MESSAGE,
          url: 'http://evil.localhost:1356/profile',
        },
        {
          type: DESIGN_PAGE_MESSAGE,
          url: 'not a url',
        },
        {
          type: 'other',
          url: `${consoleEntry}profile`,
        },
        null,
        'turystack:design-page',
      ]) {
        expect(reportedPage(data, origin), JSON.stringify(data)).toBeUndefined()
      }
    })
  })
})

/** A spec as `apps/api` writes it: one audience, its server path, its routes. */
function audienceSpec(
  audience: string,
  operations: {
    method: string
    operationId: string
    path: string
    summary: string
    tag: string
  }[],
): string {
  const paths: Record<string, Record<string, unknown>> = {}

  for (const operation of operations) {
    paths[operation.path] = {
      ...paths[operation.path],
      [operation.method]: {
        operationId: operation.operationId,
        responses: {
          '200': {
            description: 'OK',
          },
        },
        summary: operation.summary,
        tags: [
          operation.tag,
        ],
      },
    }
  }

  return `${JSON.stringify(
    {
      components: {
        schemas: {
          Exception: {
            type: 'object',
          },
        },
      },
      info: {
        description: `Quem usa ${audience}.`,
        title: audience,
        version: '1.0.0',
      },
      openapi: '3.1.0',
      paths,
      servers: [
        {
          url: `http://localhost:3000/api/v1/${audience}`,
        },
      ],
    },
    null,
    2,
  )}\n`
}

const ASYNCAPI = {
  asyncapi: '3.0.0',
  channels: {
    invitation_created: {
      address: 'iam.invitation_created',
      messages: {},
      tags: [
        {
          name: 'iam',
        },
      ],
      title: 'iam.invitation_created',
    },
    'notifications.requested': {
      address: 'turystack.notifications.requested',
      messages: {},
      tags: [
        {
          name: 'turystack',
        },
      ],
      title: 'turystack.notifications.requested',
    },
  },
  info: {
    title: 'Agenda Facil events',
    version: '1.0.0',
  },
  operations: {
    iam_publishes_invitation_created: {
      action: 'send',
      channel: {
        $ref: '#/channels/invitation_created',
      },
      title: 'CreateInvitationUseCase publishes iam.invitation_created',
    },
    SendNotificationHandler_receives_requested: {
      action: 'receive',
      channel: {
        $ref: '#/channels/notifications.requested',
      },
      title:
        'SendNotificationHandler receives turystack.notifications.requested',
    },
  },
}

/**
 * `pnpm api:generate` ends in `docs:sync --from ../apps/api/openapi`: the script is
 * run here as the generated folder has it, on specs shaped like the API's.
 */
describe('docs:sync on the generated blueprint', () => {
  const root = mkdtempSync(join(tmpdir(), 'turystack-blueprint-sync-'))
  const blueprint = join(root, 'blueprint')
  const api = join(root, 'apps/api/openapi')

  for (const [name, contents] of Object.entries(files)) {
    mkdirSync(dirname(join(blueprint, name)), {
      recursive: true,
    })
    writeFileSync(join(blueprint, name), contents)
  }

  mkdirSync(api, {
    recursive: true,
  })
  mkdirSync(join(blueprint, 'public/asyncapi'), {
    recursive: true,
  })
  mkdirSync(join(blueprint, 'public/openapi'), {
    recursive: true,
  })

  const consoleSpec = audienceSpec('console', [
    {
      method: 'post',
      operationId: 'inviteMember',
      path: '/invitations',
      summary: 'Invite a member',
      tag: 'invitation',
    },
    {
      method: 'delete',
      operationId: 'revokeInvitation',
      path: '/invitations/{invitation_id}',
      summary: 'Revoke an invitation',
      tag: 'invitation',
    },
  ])

  writeFileSync(join(api, 'console.json'), consoleSpec)
  // An audience declared ahead of its routes: a document with no operation.
  writeFileSync(join(api, 'webhooks.json'), audienceSpec('webhooks', []))
  writeFileSync(
    join(api, 'auth.json'),
    audienceSpec('auth', [
      {
        method: 'post',
        operationId: 'signIn',
        path: '/sessions',
        summary: 'Sign in',
        tag: 'session',
      },
    ]),
  )
  // A spec the API no longer writes: the sync removes it.
  writeFileSync(
    join(blueprint, 'public/openapi/public.json'),
    audienceSpec('public', []),
  )
  writeFileSync(
    join(blueprint, 'public/asyncapi/events.json'),
    JSON.stringify(ASYNCAPI),
  )

  // The project's own handler: the AsyncAPI document cannot see it.
  mkdirSync(join(root, 'apps/workers/src/domains/iam'), {
    recursive: true,
  })
  writeFileSync(
    join(root, 'apps/workers/src/domains/iam/audit-invitation.handler.ts'),
    `@Handler({
  event: InvitationCreated,
})
export class AuditInvitationHandler {}
`,
  )

  const sync = () =>
    spawnSync(
      process.execPath,
      [
        'scripts/docs-sync.ts',
        '--from',
        '../apps/api/openapi',
      ],
      {
        cwd: blueprint,
        encoding: 'utf8',
      },
    )
  const first = sync()
  const read = (name: string) => readFileSync(join(blueprint, name), 'utf8')

  afterAll(() => {
    rmSync(root, {
      force: true,
      recursive: true,
    })
  })

  it('copies every spec the API wrote and drops the one it did not', () => {
    expect(first.stderr).toBe('')
    expect(first.status).toBe(0)
    expect(read('public/openapi/console.json')).toBe(consoleSpec)
    expect(() => read('public/openapi/public.json')).toThrow()
    expect(read('content/api-reference/_meta.ts')).toContain(
      "  auth: 'Auth',\n  console: 'Console',",
    )
  })

  it('skips an audience declared ahead of its routes instead of refusing the sync', () => {
    expect(first.status).toBe(0)
    expect(first.stdout).toContain(
      '- webhooks.json ignorado: a audience ainda não tem rota',
    )
    expect(() => read('public/openapi/webhooks.json')).toThrow()
    expect(read('content/api-reference/_meta.ts')).not.toContain('webhooks')
  })

  it('gives every operation a page of its own, its HTTP method in the menu', () => {
    expect(
      read(
        'content/api-reference/console/invitation/console-invite-member.mdx',
      ),
    ).toContain('<ApiReference operation="console.inviteMember"')
    expect(
      read('content/api-reference/console/invitation/_meta.tsx'),
    ).toContain("import { EndpointTitle } from '@/components/endpoint-title'")
    expect(
      read('content/api-reference/console/invitation/_meta.tsx'),
    ).toContain('method="DELETE"')
  })

  it('gives every event a page under its domain, titled by its contract name', () => {
    const page = read('content/events/iam/invitation-created.mdx')

    expect(page).toContain('title: "iam.invitation_created"')
    expect(page).toContain('<ApiReference channel="invitation_created"')
    expect(read('content/events/_meta.ts')).toContain("iam: 'IAM',")
    expect(
      read('content/events/turystack/notifications-requested.mdx'),
    ).toContain('<ApiReference channel="notifications.requested"')
  })

  it('lists every event on the Overview, with who consumes it, and keeps the rest of the page', () => {
    const overview = read('content/events/index.mdx')

    expect(overview).toContain(
      '| [`iam.invitation_created`](/events/iam/invitation-created) | [IAM](/domains/iam) | Audit invitation |',
    )
    expect(overview).toContain(
      '| [`turystack.notifications.requested`](/events/turystack/notifications-requested) | Turystack | Send notification |',
    )
    expect(overview).not.toContain('Nenhum ainda')
    expect(overview).toContain('## Envelope')
    expect(overview).toContain('O payload de cada evento')
  })

  it('writes the same tree when run again', () => {
    const before = read('content/events/index.mdx')
    const again = sync()

    expect(again.status).toBe(0)
    expect(read('content/events/index.mdx')).toBe(before)
  })

  it('refuses an Overview that lost the generated block', () => {
    writeFileSync(
      join(blueprint, 'content/events/index.mdx'),
      files['content/events/index.mdx']?.replace(
        '{/* docs:sync events — fim */}',
        '',
      ) ?? '',
    )

    const broken = sync()

    expect(broken.status).toBe(1)
    expect(broken.stderr).toContain('docs:sync events')
  })
})
