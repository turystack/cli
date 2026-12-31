import { mkdtemp, readdir, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'

import { afterEach, describe, expect, it, vi } from 'vitest'

import { exists, writeFiles } from '../../../workspace/fs.js'
import {
  DEFAULT_FEATURES,
  featuresOf,
} from '../../create/questions/features.js'
import { ANSWERS_FILE, answersFileOf } from '../../create/questions/file.js'
import type { AppDetail } from '../../create/questions/types.js'
import { generateApiFiles } from '../../create/templates/api.js'
import {
  AUDIENCE_CONTRACT_IMPORTS_MARKER,
  AUDIENCE_CONTRACT_ROUTES_MARKER,
  generateContractFiles,
  PERMISSION_KEYS_MARKER,
} from '../../create/templates/contract.js'
import { generateDatabaseFiles } from '../../create/templates/database.js'
import { generateWebI18nFiles } from '../../create/templates/i18n.js'
import { iamDomainSources } from '../../create/templates/iam/sources.js'
import { generateInfraFiles } from '../../create/templates/infra.js'
import { generateOAuthClientsFiles } from '../../create/templates/oauth-clients.js'
import { generatePipelineFiles } from '../../create/templates/pipeline.js'
import { generateWebUiSourceFiles } from '../../create/templates/web-ui-sources.js'
import { runAddAudience } from './add-audience.js'
import { AUDIENCE_ACCESS_MARKER } from './write-audience.js'

// The files \`create\` writes, so the markers this command edits are the real ones.
const API_FILES = generateApiFiles({
  audiences: [
    'console',
  ],
  baseLocale: 'en',
  dependencies: {},
  devDependencies: {},
  features: DEFAULT_FEATURES,
  instance: 54_321,
  locales: [
    'en',
  ],
  name: 'api',
  project: 'acme',
  scope: '@acme',
})
const OAUTH_CLIENTS = generateOAuthClientsFiles({
  baseLocale: 'en',
  clients: [
    {
      callbackPath: '/callback',
      name: 'console',
      organizationKind: 'customer',
      signInLayout: 'split',
    },
  ],
  dependencies: {},
  devDependencies: {},
  features: DEFAULT_FEATURES,
  locales: [
    'en',
  ],
  scope: '@acme',
})
const WEB_UI = 'packages/web-ui/src/index.ts'
const WEB_UI_INDEX =
  generateWebUiSourceFiles({
    baseLocale: 'en',
    features: DEFAULT_FEATURES,
    locales: [
      'en',
    ],
    scope: '@acme',
  })['src/index.ts'] ?? ''
const APP_MODULE = API_FILES['src/app.module.ts'] ?? ''
const OAUTH_MODULE = 'apps/api/src/modules/platform/oauth.module.ts'
const PARTNER_MODULE = 'apps/api/src/modules/audiences/partner.module.ts'
const CONFIG_SCHEMA = API_FILES['src/config/config.schema.ts'] ?? ''
const STORAGE_CONTEXTS = API_FILES['src/storage/storage.contexts.ts'] ?? ''
const E2E_HARNESS = API_FILES['e2e/support/harness.ts'] ?? ''

const CONTRACTS = iamDomainSources('@acme', DEFAULT_FEATURES)
const ENUMS =
  generateDatabaseFiles({
    baseLocale: 'en',
    databaseName: 'acme',
    dependencies: {},
    devDependencies: {},
    features: DEFAULT_FEATURES,
    project: 'acme',
    scope: '@acme',
  })['src/schema/iam.enums.ts'] ?? ''
const CONTRACT = generateContractFiles({
  audiences: [
    'console',
  ],
  features: DEFAULT_FEATURES,
  locales: [
    'en',
  ],
  project: 'acme',
  scope: '@acme',
})
const EXEMPTIONS = CONTRACT.api['e2e/scenarios.exempt.ts'] ?? ''
const CATALOGUE = 'domains/iam/src/entities/permission/permission.constants.ts'
/** The contract's files `add audience` edits, as the repository holds them. */
const CONTRACT_FILES: Record<string, string> = {
  ...Object.fromEntries(
    Object.entries(CONTRACT.api).map(([path, source]) => [
      `apps/api/${path}`,
      source,
    ]),
  ),
  ...Object.fromEntries(
    Object.entries(CONTRACT.domain).map(([path, source]) => [
      `domains/iam/${path}`,
      source,
    ]),
  ),
}
const SESSION_CLIENTS = 'packages/database/src/schema/iam.enums.ts'
const REGISTRY = 'apps/api/src/contract/contract.ts'
/** The route contracts beside the new audience's two controllers. */
const PROFILE =
  'apps/api/src/controllers/partner/iam/profile/profile.controller.contract.ts'
const SESSION =
  'apps/api/src/controllers/partner/iam/session/session.controller.contract.ts'

const MAIN = `await Server.create(AppModule, (config) => ({
  cors: {
    origins: [
    // turystack:audience-cors
    ],
  },
  projects: [
    // turystack:audience-projects
  ],
}))
`

const SERVERLESS_FILES = generateApiFiles({
  audiences: [],
  baseLocale: 'en',
  dependencies: {},
  devDependencies: {},
  features: featuresOf({
    hosting: 'serverless',
  }),
  instance: 54_321,
  locales: [
    'en',
  ],
  name: 'api',
  project: 'acme',
  scope: '@acme',
})

async function workspace(main = MAIN): Promise<string> {
  const root = await mkdtemp(resolve(tmpdir(), 'turystack-add-audience-'))

  await writeFiles(root, {
    [ANSWERS_FILE]: answersFileOf({}),
    '.env': '',
    '.env.example': '',
    'apps/api/e2e/scenarios.exempt.ts': EXEMPTIONS,
    'apps/api/e2e/support/harness.ts': E2E_HARNESS,
    'apps/api/src/app.module.ts': APP_MODULE,
    [OAUTH_MODULE]: API_FILES['src/modules/platform/oauth.module.ts'] ?? '',
    'apps/api/src/config/config.schema.ts': CONFIG_SCHEMA,
    'apps/api/src/main.ts': main,
    'apps/api/src/storage/storage.contexts.ts': STORAGE_CONTEXTS,
    [SESSION_CLIENTS]: ENUMS,
    [REGISTRY]: CONTRACT_FILES[REGISTRY] ?? '',
    [CATALOGUE]:
      CONTRACTS['src/entities/permission/permission.constants.ts'] ?? '',
    'infra/infra.ts':
      generateInfraFiles({
        api: 'api',
        blueprint: 'blueprint',
        domain: '',
        features: DEFAULT_FEATURES,
        hosting: 'host',
        migrate: 'pnpm -w run database:migrate',
        project: 'acme',
        region: 'us-east-1',
        seed: 'pnpm -w run database:seed',
        signIn: 'auth',
        sites: [],
        stages: [
          'prd',
        ],
        workers: 'workers',
      })['infra.ts'] ?? '',
    'package.json': `${JSON.stringify(
      {
        name: 'acme',
        scripts: {
          'console:e2e': 'pnpm --filter ./apps/console run test:e2e',
        },
      },
      null,
      2,
    )}\n`,
    ...Object.fromEntries(
      Object.entries(OAUTH_CLIENTS).map(([path, source]) => [
        `packages/oauth-clients/${path}`,
        source,
      ]),
    ),
    [WEB_UI]: WEB_UI_INDEX,
    'pipeline/pipeline.ts':
      generatePipelineFiles({
        apps: [
          {
            kind: 'api',
            name: 'api',
          },
        ],
        domains: [],
        features: DEFAULT_FEATURES,
        packages: [],
        project: 'acme',
      })['pipeline.ts'] ?? '',
    'pnpm-workspace.yaml': "packages:\n  - 'apps/*'\n",
  })
  await writeFiles(
    resolve(root, 'apps/auth'),
    generateWebI18nFiles({
      baseLocale: 'en',
      domains: [],
      kind: 'auth',
      locales: [
        'en',
        'pt-br',
      ],
    }),
  )

  return root
}

const PRIVATE_SITE: AppDetail = {
  access: 'private',
  people: 'team',
  platform: 'web',
}

function add(
  root: string,
  name: string,
  permissions?: string,
  detail: Partial<AppDetail> = {},
) {
  return runAddAudience({
    detail: {
      ...PRIVATE_SITE,
      ...detail,
    },
    install: false,
    name,
    permissions,
    workingDirectory: root,
  })
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('runAddAudience', () => {
  /**
   * With `--skip-install` nothing linked the app and `src/~sdk` is empty, so
   * `dev` fails on its first import. The closing line says what comes first.
   */
  it('says what to run when it skipped the install', async () => {
    const root = await workspace()
    const printed = vi.spyOn(process.stdout, 'write')

    await add(root, 'partner')

    expect(printed.mock.calls.map(([text]) => String(text)).join('')).toContain(
      'pnpm install && pnpm api:generate && pnpm --filter ./apps/partner dev',
    )
  }, 60_000)

  /**
   * `create` proves each audience controller end to end, in its own folder;
   * an audience added later is born the same way, with no unit spec.
   */
  it('writes the controller and its e2e spec into the API', async () => {
    const root = await workspace()

    await add(root, 'partner')

    const e2e = await readFile(
      resolve(root, 'apps/api/e2e/partner/iam/profile.e2e.test.ts'),
      'utf8',
    )

    expect(e2e).toContain('const holder = await enterPartner(await signUp())')
    expect(
      await exists(
        resolve(
          root,
          'apps/api/src/controllers/partner/iam/profile/profile.controller.test.ts',
        ),
      ),
    ).toBe(false)
    expect(
      await readFile(resolve(root, 'apps/api/src/app.module.ts'), 'utf8'),
    ).toContain('    PartnerAudienceModule,\n    // turystack:audience-modules')
    expect(await readFile(resolve(root, PARTNER_MODULE), 'utf8')).toContain(
      '    ProfilePartnerController,\n',
    )
    expect(await readFile(resolve(root, PARTNER_MODULE), 'utf8')).toContain(
      "import { ProfilePartnerController } from '@/controllers/partner/iam/profile/profile.controller.js'\n",
    )
    // The audience is the prefix; the tag is the resource (CTL-2).
    const controller = await readFile(
      resolve(
        root,
        'apps/api/src/controllers/partner/iam/profile/profile.controller.ts',
      ),
      'utf8',
    )

    expect(controller).toContain("  prefix: 'partner',\n  tag: 'Profile',\n")
    expect(
      await exists(
        resolve(root, 'apps/api/src/controllers/partner/partner.controller.ts'),
      ),
    ).toBe(false)
    expect(await readFile(resolve(root, OAUTH_MODULE), 'utf8')).toContain(
      "        partner: config.get('PARTNER_ORIGIN'),\n",
    )
    expect(
      await readFile(
        resolve(root, 'apps/api/src/config/config.schema.ts'),
        'utf8',
      ),
    ).toContain(
      '  CONSOLE_ORIGIN: ORIGIN_SCHEMA,\n  PARTNER_ORIGIN: ORIGIN_SCHEMA,\n  // turystack:audience-origins\n',
    )
  }, 60_000)

  it('signs a person in by the contact their accounts have', async () => {
    const root = await workspace()

    await add(root, 'partner', undefined, {
      platform: 'both',
    })

    const entry = resolve(root, 'apps/api/e2e/support/partner-entry.ts')

    expect(await readFile(entry, 'utf8')).toContain('email: person.email,')

    const byPhone = await workspace()

    await writeFiles(byPhone, {
      [ANSWERS_FILE]: answersFileOf({
        contact: 'phone',
        other_contact: 'none',
      }),
    })
    await add(byPhone, 'partner', undefined, {
      platform: 'both',
    })

    const phoneEntry = await readFile(
      resolve(byPhone, 'apps/api/e2e/support/partner-entry.ts'),
      'utf8',
    )

    expect(phoneEntry.split('identifier: person.phone,')).toHaveLength(3)
    expect(phoneEntry).not.toContain('person.email')
  })

  it('fills the empty folder create leaves for the end user’s app', async () => {
    const root = await workspace()

    await writeFiles(resolve(root, 'apps/customer'), {
      '.gitkeep': '',
    })
    await add(root, 'customer', undefined, {
      people: 'customer',
    })

    const entries = await readdir(resolve(root, 'apps/customer'))

    expect(entries).toContain('package.json')
    expect(entries).not.toContain('.gitkeep')
  })

  /**
   * The app an added audience gets is the one `create` writes for the
   * console: the rail, the header with the language switch and the account
   * menu, signing out against its own audience, and a sign-in beside the
   * brand panel.
   */
  it('writes the same shell as the apps create writes, signing out of its own audience', async () => {
    const root = await workspace()

    await add(root, 'partner')

    const app = (path: string) =>
      readFile(resolve(root, 'apps/partner', path), 'utf8')
    const shell = await app('src/layouts/app-layout/app-layout.tsx')

    // The frame is the shell of packages/web-ui; the app adds what is its own.
    expect(shell).toContain('<ApplicationShell')
    expect(shell).toContain('onEndSession={account.signOut}')
    // An organization's product: its rail is headed by the organization (roadmap 33 item 6).
    expect(shell).toContain('organization={account.profile?.organization}')
    expect(await app('src/routes/_app.tsx')).toContain('onNavigate={navigate}')
    expect(
      await app(
        'src/features/account/hooks/use-user-sign-out/use-user-sign-out.ts',
      ),
    ).toContain('useSignOut()')
    expect(await app('react-query-sdk.config.ts')).toContain(
      "input: '../api/openapi/partner.json',",
    )
    expect(
      await readFile(
        resolve(root, 'packages/oauth-clients/src/clients.constants.ts'),
        'utf8',
      ),
    ).toContain("signInLayout: 'split'")
  })

  /**
   * The auth audience only signs people in; an added audience signs people
   * out of itself, at \`POST /api/v1/partner/session:sign-out\`, the same way
   * \`create\` writes it for the console.
   */
  it('writes the sign-out controller and its tests into the API', async () => {
    const root = await workspace()

    await add(root, 'partner')

    const api = (path: string) =>
      readFile(resolve(root, 'apps/api/src', path), 'utf8')
    const suite = (path: string) =>
      readFile(resolve(root, 'apps/api/e2e', path), 'utf8')
    const module = await api('modules/audiences/partner.module.ts')

    expect(module).toContain('    SessionPartnerController,\n')
    expect(module).toContain(
      "import { SessionPartnerController } from '@/controllers/partner/iam/session/session.controller.js'\n",
    )

    const controller = await api(
      'controllers/partner/iam/session/session.controller.ts',
    )

    expect(controller).toContain("  prefix: 'partner',\n  tag: 'Session',\n")
    expect(controller).toContain("path: 'session::sign-out',")
    expect(
      await exists(
        resolve(
          root,
          'apps/api/src/controllers/partner/iam/session/session.controller.test.ts',
        ),
      ),
    ).toBe(false)
    expect(
      await exists(
        resolve(
          root,
          'apps/api/src/controllers/partner/iam/session/session.controller.e2e.test.ts',
        ),
      ),
    ).toBe(false)

    // A real session, signed in through the new client: a refresh token the
    // API never stored is refused before the sign-out is ever reached.
    const signOut = await suite('partner/iam/session.e2e.test.ts')

    expect(signOut).toContain('await enterPartner(await signUp())')
    expect(await suite('support/partner-entry.ts')).toContain(
      "const flow = await authorize('partner')",
    )
    expect(signOut).not.toContain('issueTokens')
    // …whose session the API can record as signed in to partner.
    expect(await readFile(resolve(root, SESSION_CLIENTS), 'utf8')).toContain(
      "  'partner',\n  // turystack:audience-enum",
    )
    expect(await suite('support/harness.ts')).toContain(
      "  partner: 'PARTNER_ORIGIN',\n  // turystack:audience-e2e-origins",
    )

    // Each of its operations is called, like the first audience's.
    const e2e = `${await suite('partner/iam/profile.e2e.test.ts')}${signOut}`

    for (const tag of [
      '@partner.getProfile:default',
      '@partner.updateProfile:default',
      '@partner.signOut:default',
    ]) {
      expect(e2e).toContain(tag)
    }
  })

  it('sweeps the access of the audience, with who signed in to it and who did not', async () => {
    const root = await workspace()

    await add(root, 'partner')
    await add(root, 'helpdesk', undefined, {
      people: 'platform',
    })

    const sweepOf = (audience: string) =>
      readFile(
        resolve(root, `apps/api/e2e/${audience}/access.e2e.test.ts`),
        'utf8',
      )

    expect(await sweepOf('partner')).toContain(
      `      other_app: await signUp(),
      without_keys: await enterPartner(await withoutKeys()),
    }

    await expect(wrongAccess('partner', callers)).resolves.toEqual([])`,
    )
    expect(await sweepOf('helpdesk')).toContain(
      'without_keys: await enterHelpdesk(await operatorWithoutKeys()),',
    )
  }, 60_000)

  it('writes nothing when a file it edits lost its marker', async () => {
    const root = await workspace(
      MAIN.replace('    // turystack:audience-projects\n', ''),
    )

    const before = await readFile(
      resolve(root, 'apps/api/src/app.module.ts'),
      'utf8',
    )
    const refusal = await add(root, 'partner').catch((error: unknown) => error)

    expect((refusal as Error).message).toContain('Nothing was written')
    expect((refusal as Error).message).toContain('turystack:audience-projects')
    expect(await exists(resolve(root, 'apps/partner'))).toBe(false)
    expect(
      await exists(resolve(root, 'apps/api/src/controllers/partner')),
    ).toBe(false)
    expect(
      await readFile(resolve(root, 'apps/api/src/app.module.ts'), 'utf8'),
    ).toBe(before)
  })

  /**
   * `create` writes the console and the backoffice in every repository,
   * beside the API, the sign-in app and the blueprint: each name is refused
   * by what it is, before anything is read or written.
   */
  it.each([
    'auth',
    'api',
    'blueprint',
    'console',
    'backoffice',
    'support',
    'test',
    'workers',
  ])('refuses %s, a name create already gave', async (name) => {
    const root = await workspace()
    const refusal = await add(root, name).catch((error: unknown) => error)

    expect((refusal as Error).message).toMatch(/already exists/u)
    expect(
      await exists(resolve(root, `apps/api/src/controllers/${name}`)),
    ).toBe(false)
  })

  it('writes the new app’s shortcuts into the root, as create writes every app’s', async () => {
    const root = await workspace()

    await add(root, 'partner')

    const { scripts } = JSON.parse(
      await readFile(resolve(root, 'package.json'), 'utf8'),
    ) as {
      scripts: Record<string, string>
    }

    expect(scripts).toMatchObject({
      'console:e2e': 'pnpm --filter ./apps/console run test:e2e',
      'partner:dev': 'pnpm --filter ./apps/partner run dev',
      'partner:e2e': 'pnpm --filter ./apps/partner run test:e2e',
      'partner:e2e:ui': 'pnpm --filter ./apps/partner run test:e2e:ui',
    })
  })

  it("registers the added audience as an organization's product", async () => {
    const root = await workspace()

    await add(root, 'partner')

    expect(
      await readFile(
        resolve(root, 'packages/oauth-clients/src/clients.constants.ts'),
        'utf8',
      ),
    ).toContain("organizationKind: 'customer'")
  }, 60_000)

  /**
   * The app's unit tests and build run in CI only once the pipeline names it:
   * `pnpm pipeline:check` fails on an app folder the declaration misses.
   */
  it('adds the app to the pipeline declaration', async () => {
    const root = await workspace()

    await add(root, 'partner')

    expect(
      await readFile(resolve(root, 'pipeline/pipeline.ts'), 'utf8'),
    ).toContain(
      "    {\n      kind: 'spa',\n      name: 'partner',\n    },\n    // turystack:pipeline-apps",
    )
    // And where it runs: its site, so pnpm pipeline:check finds it deployed.
    expect(await readFile(resolve(root, 'infra/infra.ts'), 'utf8')).toContain(
      "    partner: site({\n      app: 'partner',\n    }),\n    // turystack:infra-sites",
    )
  }, 60_000)

  it('registers the controllers on the server module when the API runs on Lambda', async () => {
    const root = await workspace()
    const files = [
      'src/app.module.ts',
      'src/config/cors-origins.ts',
      'src/main.ts',
      'src/modules/platform/server.module.ts',
    ]

    await writeFiles(root, {
      [ANSWERS_FILE]: answersFileOf({
        hosting: 'serverless',
      }),
      ...Object.fromEntries(
        files.map((file) => [
          `apps/api/${file}`,
          SERVERLESS_FILES[file] ?? '',
        ]),
      ),
    })

    await add(root, 'partner')

    const read = (file: string) =>
      readFile(resolve(root, 'apps/api', file), 'utf8')

    expect(await read('src/modules/platform/server.module.ts')).toMatch(
      /PartnerAudienceModule,\s+\/\/ turystack:audience-modules/u,
    )
    expect(await read('src/config/cors-origins.ts')).toContain(
      "config.get('PARTNER_ORIGIN'),",
    )
    expect(await read('src/app.module.ts')).not.toContain('Partner')
    expect(await read('src/main.ts')).not.toContain('PARTNER_ORIGIN')
  }, 60_000)

  it('writes nothing when the pipeline declaration lost its marker', async () => {
    const root = await workspace()

    await writeFiles(root, {
      'pipeline/pipeline.ts': 'export default {}\n',
    })

    const refusal = await add(root, 'partner').catch((error: unknown) => error)

    expect((refusal as Error).message).toContain(
      `${resolve(root, 'pipeline/pipeline.ts')}: // turystack:pipeline-apps`,
    )
    expect(await exists(resolve(root, 'apps/partner'))).toBe(false)
  })

  it('writes nothing when the client registry has no list to add to', async () => {
    const root = await workspace()

    await writeFiles(root, {
      'packages/oauth-clients/src/clients.constants.ts':
        'export const OTHER = {}\n',
    })

    const before = await readFile(
      resolve(root, 'apps/api/src/app.module.ts'),
      'utf8',
    )
    const refusal = await add(root, 'partner').catch((error: unknown) => error)

    expect((refusal as Error).message).toContain('export const CLIENTS')
    expect(await exists(resolve(root, 'apps/partner'))).toBe(false)
    expect(
      await readFile(resolve(root, 'apps/api/src/app.module.ts'), 'utf8'),
    ).toBe(before)
  })

  /**
   * The controller guards its profile with \`PERMISSION.<name>.profile\`. A
   * catalogue that does not publish the pair is a project that no longer
   * typechecks, and one that does not seed it is a surface nobody can reach.
   */
  it('publishes, seeds and files the profile pair of the new audience', async () => {
    const root = await workspace()

    await add(root, 'partner')

    const catalogue = await readFile(resolve(root, CATALOGUE), 'utf8')

    expect(catalogue).toContain("read: 'partner:profile.read',")
    expect(catalogue).toContain("update: 'partner:profile.update',")
    expect(catalogue).toContain('key: PERMISSION.partner.profile.read,')
    expect(catalogue).toContain('key: PERMISSION.partner.profile.update,')
    // No role lists the pair: the seed grants it through Role.ownAccountKeys.
    expect(catalogue).not.toContain('ADDED_AUDIENCE_PROFILE_KEYS')
    expect(await readFile(resolve(root, SESSION_CLIENTS), 'utf8')).toContain(
      "'partner',",
    )
    expect(
      await readFile(
        resolve(
          root,
          'apps/api/src/controllers/partner/iam/profile/profile.controller.ts',
        ),
        'utf8',
      ),
    ).toContain('@ACL(PERMISSION.partner.profile.read)')
  }, 60_000)

  /**
   * The API serves the new audience from the moment this command ends, so the
   * contract declares it too, with literals `gate:contract-drift` can read: a
   * controller the contract does not declare fails the gate, and a Design would
   * answer the new app 404 on its own profile.
   */
  it('adds the routes of the new audience to the contract', async () => {
    const root = await workspace()

    await add(root, 'partner')

    const profile = await readFile(resolve(root, PROFILE), 'utf8')
    const session = await readFile(resolve(root, SESSION), 'utf8')

    const registry = await readFile(resolve(root, REGISTRY), 'utf8')
    const keys = await readFile(resolve(root, CATALOGUE), 'utf8')

    expect(profile.match(/audience: 'partner',/gu)).toHaveLength(2)
    expect(profile).toContain("mocks: profileMocks('partner'),")
    expect(profile).toContain("mocks: updateProfileMocks('partner'),")
    expect(session).toContain("audience: 'partner',\n    body: emptyBody,")
    expect(session).not.toContain("path: 'sessions'")
    expect(registry).toContain(
      "import { profilePartnerRoutes } from '@/controllers/partner/iam/profile/profile.controller.contract.js'",
    )
    // Beside the controllers it describes (CTL-12), and nothing in a package.
    expect(await exists(resolve(root, 'packages/contract'))).toBe(false)
    expect(
      await exists(
        resolve(
          root,
          'apps/api/src/controllers/partner/iam/profile/profile.controller.ts',
        ),
      ),
    ).toBe(true)
    expect(registry).toContain('    ...profilePartnerRoutes,\n')
    expect(registry).toContain('    ...sessionPartnerRoutes,\n')
    expect(keys).toContain(
      "  'partner:profile.read',\n  'partner:profile.update',\n  // turystack:audience-permission-keys",
    )
  }, 60_000)

  it.each([
    [
      REGISTRY,
      AUDIENCE_CONTRACT_IMPORTS_MARKER,
    ],
    [
      REGISTRY,
      AUDIENCE_CONTRACT_ROUTES_MARKER,
    ],
    [
      CATALOGUE,
      PERMISSION_KEYS_MARKER,
    ],
  ])('writes nothing when %s lost its marker', async (path, marker) => {
    const root = await workspace()

    await writeFiles(root, {
      [path]: (
        CONTRACT_FILES[path] ??
        CONTRACTS['src/entities/permission/permission.constants.ts'] ??
        ''
      ).replace(`${marker}\n`, ''),
    })

    const refusal = await add(root, 'partner').catch((error: unknown) => error)

    expect((refusal as Error).message).toContain('Nothing was written')
    expect((refusal as Error).message).toContain(marker.trim())
    expect(await exists(resolve(root, 'apps/partner'))).toBe(false)
  })

  it('indexes a name that is not an identifier', async () => {
    const root = await workspace()

    await add(root, 'partner-portal')

    const catalogue = await readFile(resolve(root, CATALOGUE), 'utf8')

    expect(catalogue).toContain("'partner-portal': {")
    expect(catalogue).toContain(
      "key: PERMISSION['partner-portal'].profile.read,",
    )
  }, 60_000)

  it('registers the pair once when the catalogue already holds it', async () => {
    const root = await workspace()
    const once = (
      CONTRACTS['src/entities/permission/permission.constants.ts'] ?? ''
    ).replace(
      '  // turystack:audience-permissions',
      `  partner: {
    profile: {
      read: 'partner:profile.read',
      update: 'partner:profile.update',
    },
  },
  // turystack:audience-permissions`,
    )

    await writeFiles(root, {
      [CATALOGUE]: once,
    })
    await add(root, 'partner')

    const catalogue = await readFile(resolve(root, CATALOGUE), 'utf8')

    expect(catalogue.match(/read: 'partner:profile\.read',/gu)).toHaveLength(1)
    expect(
      catalogue.match(/key: PERMISSION\.partner\.profile\.read,/gu),
    ).toHaveLength(1)
  }, 60_000)

  it("declares the audience's clients and namespace in the declaration create writes", async () => {
    const root = await workspace()

    await add(root, 'partner')

    const catalogue = await readFile(resolve(root, CATALOGUE), 'utf8')

    expect(catalogue).toContain(
      `  partner: {\n    access: 'partner:app.access',\n    clients: [\n      'partner',\n    ],\n    permissions: 'partner',\n  },\n${AUDIENCE_ACCESS_MARKER}`,
    )
  }, 60_000)

  it('publishes the profile pair under the namespace --permissions names, and guards with it', async () => {
    const root = await workspace()

    await add(root, 'member', 'customer')

    const read = (path: string) => readFile(resolve(root, path), 'utf8')
    const catalogue = await read(CATALOGUE)
    const controller = await read(
      'apps/api/src/controllers/member/iam/profile/profile.controller.ts',
    )
    const contract = await read(
      'apps/api/src/controllers/member/iam/profile/profile.controller.contract.ts',
    )
    const e2e = await read('apps/api/e2e/member/iam/profile.e2e.test.ts')

    expect(catalogue).toContain("read: 'customer:profile.read',")
    expect(catalogue).toContain('key: PERMISSION.customer.profile.read,')
    expect(catalogue).toContain("audience: 'customer',")
    expect(catalogue).not.toContain('member:profile')
    expect(controller).toContain('@ACL(PERMISSION.customer.profile.read)')
    expect(controller).toContain("prefix: 'member',")
    expect(contract).toContain("mocks: profileMocks('customer'),")
    expect(contract).toContain("audience: 'member',")
    expect(e2e).toContain(
      "expect(read.body.permissions).toContain('customer:profile.read')",
    )
  }, 60_000)

  it('adds no key for a namespace the catalogue already publishes', async () => {
    const root = await workspace()
    const before = await readFile(resolve(root, CATALOGUE), 'utf8')

    await add(root, 'management', 'console')

    const access = `  management: {\n    access: 'console:app.access',\n    clients: [\n      'management',\n    ],\n    permissions: 'console',\n  },\n`

    expect(
      (await readFile(resolve(root, CATALOGUE), 'utf8')).replace(access, ''),
    ).toBe(before)
    expect(
      await readFile(
        resolve(
          root,
          'apps/api/src/controllers/management/iam/profile/profile.controller.ts',
        ),
        'utf8',
      ),
    ).toContain('@ACL(PERMISSION.console.profile.read)')
  }, 60_000)

  it('writes no declaration where the catalogue keeps none, as a repository older than it', async () => {
    const root = await workspace()
    const template =
      CONTRACTS['src/entities/permission/permission.constants.ts'] ?? ''
    const start = template.indexOf('export const AUDIENCE_ACCESS')
    const end = template.indexOf('} as const satisfies', start)
    const older = `${template.slice(0, start)}${template.slice(template.indexOf('\n', end) + 1)}`

    expect(older).not.toContain(AUDIENCE_ACCESS_MARKER)

    await writeFiles(root, {
      [CATALOGUE]: older,
    })
    await add(root, 'partner')

    const catalogue = await readFile(resolve(root, CATALOGUE), 'utf8')

    expect(catalogue).not.toContain("permissions: 'partner'")
  }, 60_000)

  it('writes nothing when the catalogue lost its marker', async () => {
    const root = await workspace()

    await writeFiles(root, {
      [CATALOGUE]: (
        CONTRACTS['src/entities/permission/permission.constants.ts'] ?? ''
      ).replace('  // turystack:audience-permission-seeds\n', ''),
    })

    const refusal = await add(root, 'partner').catch((error: unknown) => error)

    expect((refusal as Error).message).toContain('Nothing was written')
    expect((refusal as Error).message).toContain(
      'turystack:audience-permission-seeds',
    )
    expect(await exists(resolve(root, 'apps/partner'))).toBe(false)
  })
})

const OAUTH = 'packages/oauth-clients/src'

function reader(root: string) {
  return (path: string) => readFile(resolve(root, path), 'utf8')
}

describe('a private app', () => {
  it('has the one provider that always signs in, and nothing of a public one', async () => {
    const root = await workspace()
    const read = reader(root)

    await add(root, 'partner')

    expect(
      await read('apps/partner/src/layouts/root-layout/root-layout.tsx'),
    ).toMatch(/<AuthProvider\s+client="partner"/u)
    expect(await exists(resolve(root, 'apps/partner/src/routes/_open'))).toBe(
      false,
    )
    expect(await exists(resolve(root, `${OAUTH}/react/open`))).toBe(false)
    expect(await read(`${OAUTH}/react/index.tsx`)).not.toContain('Open')
    expect(await read(`${OAUTH}/clients.types.ts`)).not.toContain('native')
    expect(await read(OAUTH_MODULE)).not.toContain('refreshTokenSecret')
  }, 60_000)

  it('tells the sign-in app where the new one lives, once', async () => {
    const root = await workspace()
    const read = reader(root)
    const origin = 'PARTNER_ORIGIN=http://partner.acme.localhost:1356\n'

    await add(root, 'partner')

    for (const file of [
      '.env.example',
      'apps/auth/.env.example',
      'apps/auth/.env',
    ]) {
      expect((await read(file)).split(origin), file).toHaveLength(2)
    }
  }, 60_000)
})

describe('a public app', () => {
  it('opens `/` signed out, and asks for a session only in its own tree', async () => {
    const root = await workspace()
    const read = reader(root)

    await add(root, 'shop', undefined, {
      access: 'public',
      people: 'customer',
    })

    const layout = await read(
      'apps/shop/src/layouts/root-layout/root-layout.tsx',
    )
    const tree = await read('apps/shop/src/routes/_app.tsx')

    expect(layout).toMatch(/<OpenAuthProvider\s+client="shop"/u)
    expect(layout).not.toMatch(/\bAuthProvider\b|UserProfileProvider/u)
    expect(tree).toContain('<SessionBoundary>')
    expect(tree).toContain('<UserProfileProvider>')
    expect(await read('apps/shop/src/routes/_open/index.tsx')).toContain(
      "createFileRoute('/_open/')",
    )
    expect(await read('apps/shop/src/routes/_app/home.tsx')).toContain(
      "createFileRoute('/_app/home')",
    )
    expect(
      await exists(resolve(root, 'apps/shop/src/routes/_app/index.tsx')),
    ).toBe(false)
    expect(await read('apps/shop/e2e/home.e2e.test.ts')).not.toContain(
      "goto('/')",
    )
  }, 60_000)

  it('gives the package the open provider once, however many public apps there are', async () => {
    const root = await workspace()
    const read = reader(root)
    const open = {
      access: 'public',
    } as const

    await add(root, 'shop', undefined, open)
    await add(root, 'events', undefined, open)

    expect(
      (await read(`${OAUTH}/react/index.tsx`)).match(
        /export \{ OpenAuthProvider \}/gu,
      ),
    ).toHaveLength(1)
    expect(
      await exists(
        resolve(root, `${OAUTH}/react/open/open-auth-provider.test.tsx`),
      ),
    ).toBe(true)
    // The frame and the first page of the open tree have one owner too.
    expect(
      (await read(WEB_UI)).match(/open-application-(?:layout|welcome)/gu),
    ).toHaveLength(2)
    expect(await read('apps/events/src/routes/_open.tsx')).toContain(
      "import { OpenApplicationLayout } from '@acme/web-ui'",
    )
  }, 60_000)

  it('says the open page in every language the repository ships', async () => {
    const root = await workspace()
    const read = reader(root)

    await add(root, 'shop', undefined, {
      access: 'public',
    })

    expect(await read('apps/shop/src/i18n/en/open/index.ts')).toContain(
      "signIn: 'Sign in'",
    )
    expect(await read('apps/shop/src/i18n/pt-br/open/index.ts')).toContain(
      "signIn: 'Entrar'",
    )
    expect(await read('apps/shop/src/i18n/pt-br/index.ts')).toContain('open,')
  }, 60_000)
})

const OWN_BY_NATURE =
  /^src\/(?:main\.tsx|router\.tsx|styles\.css|routes\/|i18n\/)|\.d\.ts$/u

/** The files of `src/` two apps would have to share, as `no-duplicate-across-apps` reads them. */
async function judgedFiles(root: string, app: string): Promise<string[]> {
  const directory = resolve(root, 'apps', app)
  const paths = await readdir(resolve(directory, 'src'), {
    recursive: true,
  })
  const sources = await Promise.all(
    paths
      .map((path) => `src/${path}`)
      .filter((path) => /\.tsx?$/u.test(path) && !OWN_BY_NATURE.test(path))
      .map((path) => readFile(resolve(directory, path), 'utf8')),
  )

  return sources.filter((source) => {
    const lines = source.split('\n').filter((line) => line.trim() !== '')

    return lines.length >= 3 && !/['"]@\/~sdk/u.test(source)
  })
}

describe('two apps of the same kind', () => {
  it.each([
    'private',
    'public',
  ] as const)(
    'repeat no file between them: %s',
    async (access) => {
      const root = await workspace()

      await add(root, 'shop', undefined, {
        access,
      })
      await add(root, 'events', undefined, {
        access,
      })

      const shop = await judgedFiles(root, 'shop')
      const events = await judgedFiles(root, 'events')

      expect(shop.length).toBeGreaterThan(0)
      expect(shop.filter((source) => events.includes(source))).toEqual([])
    },
    60_000,
  )
})

describe('a native app', () => {
  const NATIVE = {
    platform: 'native',
  } as const

  it('writes the API side alone: no folder, no origin, no site', async () => {
    const root = await workspace()
    const read = reader(root)
    const untouched = [
      'package.json',
      'pipeline/pipeline.ts',
      'infra/infra.ts',
      '.env.example',
      'apps/api/src/config/config.schema.ts',
      'apps/api/e2e/support/harness.ts',
    ]
    const before = await Promise.all(untouched.map(read))

    await add(root, 'courier', undefined, NATIVE)

    expect(await Promise.all(untouched.map(read))).toEqual(before)
    expect(await exists(resolve(root, 'apps/courier'))).toBe(false)
    expect(
      await exists(
        resolve(
          root,
          'apps/api/src/controllers/courier/iam/profile/profile.controller.ts',
        ),
      ),
    ).toBe(true)
    expect(await read(REGISTRY)).toContain('...profileCourierRoutes,')
  }, 60_000)

  it('registers a client of kind native, and the secret its refresh needs', async () => {
    const root = await workspace()
    const read = reader(root)

    await add(root, 'courier', undefined, NATIVE)

    expect(await read(`${OAUTH}/clients.constants.ts`)).toMatch(
      /courier: \{\s+organizationKind: 'customer',\s+platform: 'native',\s+scopes: \[\],\s+\}/u,
    )
    expect(await read(`${OAUTH}/clients.types.ts`)).toContain(
      'export type OAuthClientConfig = NativeClientConfig | WebClientConfig',
    )
    expect(await read(OAUTH_MODULE)).toContain(
      "      refreshTokenSecret: config.get('ACCESS_SECRET'),\n      sessions: SessionLedger,",
    )
  }, 60_000)

  it('proves the sign-in only an app makes, which leaves the exemptions', async () => {
    const root = await workspace()
    const read = reader(root)

    await add(root, 'courier', undefined, NATIVE)

    const session = await read('apps/api/e2e/courier/iam/session.e2e.test.ts')
    const exempt = await read('apps/api/e2e/scenarios.exempt.ts')

    for (const scenario of [
      '@auth.createTransaction:default',
      '@auth.refreshSession:default',
    ]) {
      expect(EXEMPTIONS).toContain(scenario)
      expect(session).toContain(scenario)
      expect(exempt).not.toContain(scenario)
    }
  }, 60_000)

  it('says the native project is not generated yet, in the language of the repository', async () => {
    const root = await workspace()
    const printed = vi.spyOn(process.stdout, 'write')

    await add(root, 'courier', undefined, NATIVE)

    expect(printed.mock.calls.map(([text]) => String(text)).join('')).toContain(
      'O projeto nativo (iOS e Android) ainda não é gerado.',
    )
  }, 60_000)

  it('gives the app a client of its own beside the site’s, in one audience', async () => {
    const root = await workspace()
    const read = reader(root)

    await add(root, 'partner', undefined, {
      platform: 'both',
    })
    await add(root, 'courier', undefined, {
      platform: 'both',
    })

    const catalogue = await read(CATALOGUE)

    expect(await exists(resolve(root, 'apps/partner/package.json'))).toBe(true)
    expect(catalogue).toContain(
      "    clients: [\n      'partner',\n      'partner-app',\n    ],",
    )
    expect(await read(SESSION_CLIENTS)).toContain("  'courier-app',\n")
    expect(
      (await read(`${OAUTH}/clients.types.ts`)).match(
        /export type NativeClientConfig/gu,
      ),
    ).toHaveLength(1)
  }, 60_000)
})

describe('who uses the app', () => {
  it('gives your own team the backoffice’s permissions, across organizations', async () => {
    const root = await workspace()
    const read = reader(root)

    await add(root, 'helpdesk', undefined, {
      people: 'platform',
    })

    expect(await read(CATALOGUE)).toMatch(
      /helpdesk: \{\s+access: 'backoffice:app\.access',\s+clients: \[\s+'helpdesk',\s+\],\s+operator: true,\s+permissions: 'backoffice',/u,
    )
    expect(await read(`${OAUTH}/clients.constants.ts`)).toMatch(
      /helpdesk: \{\s+callbackPath: '\/callback',\s+organizationKind: 'platform',\s+scopes: \[\],\s+signInLayout: 'centered',/u,
    )
    expect(
      await read('apps/api/e2e/helpdesk/iam/profile.e2e.test.ts'),
    ).toContain('enterHelpdesk(await operator())')
  }, 60_000)

  it('keeps the platform’s permissions to the platform’s own apps', async () => {
    const root = await workspace()

    await expect(add(root, 'shop', 'backoffice')).rejects.toThrow(
      'add --people platform',
    )
    expect(await exists(resolve(root, 'apps/shop'))).toBe(false)
  }, 60_000)

  it('records an added client named like a role kind', async () => {
    const root = await workspace()

    await add(root, 'customer', undefined, {
      people: 'customer',
    })

    expect(await readFile(resolve(root, SESSION_CLIENTS), 'utf8')).toContain(
      "  'customer',\n  // turystack:audience-enum",
    )
  }, 60_000)
})

describe('what the repository keeps', () => {
  it('records the app beside the other answers, and nothing else changes', async () => {
    const root = await workspace()
    const read = async () =>
      JSON.parse(await readFile(resolve(root, ANSWERS_FILE), 'utf8')) as Record<
        string,
        unknown
      >

    await writeFiles(root, {
      [ANSWERS_FILE]: answersFileOf({
        color: '#0B6B57',
        conversation_locale: 'es',
      }),
    })
    await add(root, 'shop', undefined, {
      access: 'public',
      people: 'customer',
    })
    await add(root, 'customer', undefined, {
      people: 'customer',
    })

    expect(await read()).toEqual({
      app_details: {
        customer: {
          access: 'private',
          people: 'customer',
          platform: 'web',
        },
        shop: {
          access: 'public',
          people: 'customer',
          platform: 'web',
        },
      },
      apps: [
        'console',
        'backoffice',
        'customer',
      ],
      color: '#0B6B57',
      conversation_locale: 'es',
      other_apps: [
        'shop',
      ],
    })
  }, 60_000)
})
