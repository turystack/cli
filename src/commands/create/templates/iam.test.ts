import { describe, expect, it } from 'vitest'

import { SUPPORTED_LOCALES } from '../../../workspace/locales.js'
import { featuresOf } from '../questions/features.js'
import { EMAIL_LAYOUT_COPY, IAM_EMAIL_COPY } from './i18n.js'
import { generateIamFiles } from './iam.js'

// The fullest shape: every table, route and permission the model has.
const WORKSPACES = featuresOf({
  invite_scope: 'workspaces',
  tenancy: 'workspaces',
})

const files = generateIamFiles({
  dependencies: {},
  devDependencies: {},
  features: WORKSPACES,
  scope: '@acme',
})

const AGGREGATES = [
  'invitation',
  'membership',
  'organization',
  'otp',
  'permission',
  'role',
  'session',
  'user-social-identity',
  'user',
  'workspace',
] as const

/** The entity schemas, which `domains/iam` holds (`PRJ-6`). */
const schemas = Object.entries(files).filter(([path]) =>
  path.endsWith('.schema.ts'),
)

/** The `key: value` lines of every `z.object({ … })` in a source. */
function fields(source: string): string[][] {
  return [
    ...source.matchAll(/= z\.object\(\{\n([\s\S]*?)\n\}\)/gu),
  ].map((block) =>
    (block[1] ?? '').split(/\n(?= {2}\w+:)/u).map((field) => field.trim()),
  )
}

/** The operations of one kind, `<kind>/<context>/<operation>/<operation>.ts`. */
function operationsOf(kind: 'orchestrators' | 'use-cases'): string[] {
  return Object.keys(files).filter((path) => {
    const match = new RegExp(
      `^src/${kind}/[\\w-]+/([\\w-]+)/([\\w-]+)\\.${kind === 'orchestrators' ? 'orchestrator' : 'use-case'}\\.ts$`,
      'u',
    ).exec(path)

    return match !== null && match[1] === match[2]
  })
}

/** The tables an operation injects with `@InjectRepository('<table>')`. */
function injectedTables(source: string): string[] {
  return [
    ...source.matchAll(/@InjectRepository\('(\w+)'\)/gu),
  ].map((match) => match[1] ?? '')
}

describe('the IAM entity schemas', () => {
  /**
   * The metadata is what the generated contract publishes; a field without it
   * reaches the docs as a name and a type (`SCH-4`, `SCH-L4`). A field that
   * is a named schema carries the named schema's.
   */
  it('chains description and example on every field', () => {
    expect(schemas.length).toBeGreaterThan(5)

    for (const [path, source] of schemas) {
      for (const field of fields(source).flat()) {
        const referencesSchema = /^\w+: \w+Schema,$/u.test(field)

        if (referencesSchema) {
          continue
        }

        expect(`${path} ${field}`).toMatch(
          /\.meta\(\{\s+description: '[^']+',\s+example:\s/u,
        )
      }
    }
  })

  /** A closed set of a column is declared once, in `packages/database` (`TAB-4`). */
  it('reads every closed set of a column from the enums file of its domain', () => {
    for (const [path, source] of schemas) {
      const literal = /z\s*\.enum\(\[\s*'/u.test(source)

      expect(`${path} ${literal}`).toBe(`${path} false`)
    }

    expect(files['src/entities/otp/otp.schema.ts']).toContain(
      "import { OTP_CHANNELS, OTP_PURPOSES } from '@acme/database'",
    )
  })

  it.each([
    [
      'src/entities/user/user.schema.ts',
      'user_id name avatar_url email phone password_hash time_zone locale failed_sign_in_attempts email_verified_at phone_verified_at password_changed_at last_signed_in_at sign_in_unlocks_at created_at updated_at',
    ],
    [
      'src/entities/otp/otp.schema.ts',
      'otp_id user_id purpose channel target code_hash attempts expires_at consumed_at created_at',
    ],
  ])('orders %s as the model does (SCH-8)', (path, order) => {
    const name = /([\w-]+)\.schema\.ts$/u.exec(path)?.[1]
    const source = files[path] ?? ''
    const start = source.indexOf(`export const ${name}Schema = z.object({`)
    const shape = fields(source.slice(start))[0] ?? []

    expect(shape.map((field) => field.split(':')[0])).toEqual(order.split(' '))
  })
})

describe('the aggregates', () => {
  /**
   * Only the edges have a schema (`PRJ-6`): the entity's is one of its
   * aggregate's files, and nothing in the domain imports the API.
   */
  it('hold their entity schema, and import nothing from the API', () => {
    expect(schemas.map(([path]) => path).sort()).toEqual(
      AGGREGATES.map(
        (aggregate) => `src/entities/${aggregate}/${aggregate}.schema.ts`,
      ).sort(),
    )
    expect(
      Object.entries(files)
        .filter(([, source]) =>
          /from '(?:@acme\/(?:api|contract)|[./]*apps\/api)/u.test(source),
        )
        .map(([path]) => path),
    ).toEqual([])
  })

  it.each(AGGREGATES)(
    '%s is the five files, its constants, its events and its entity test (PRJ-4, PRJ-12, EVT-1)',
    (aggregate) => {
      const own = Object.keys(files)
        .filter((path) => path.startsWith(`src/entities/${aggregate}/`))
        .map((path) => path.replace(`src/entities/${aggregate}/`, ''))

      expect(own).toEqual(
        expect.arrayContaining([
          `${aggregate}.entity.test.ts`,
          `${aggregate}.entity.ts`,
          `${aggregate}.mock.ts`,
          `${aggregate}.schema.ts`,
          `${aggregate}.types.ts`,
          'index.ts',
        ]),
      )
      expect(
        own.filter(
          (path) =>
            ![
              'entity.test.ts',
              'entity.ts',
              'mock.ts',
              'schema.ts',
              'types.ts',
              'constants.ts',
              'event.ts',
            ].some((suffix) => path === `${aggregate}.${suffix}`) &&
            path !== 'index.ts',
        ),
      ).toEqual([])
    },
  )

  /** ENT-L2: the fields and the constructor are the schema's, never a hand-written row. */
  it('build each entity and mock from the schema they infer', () => {
    for (const aggregate of AGGREGATES) {
      const entity = files[`src/entities/${aggregate}/${aggregate}.entity.ts`]
      const mock = files[`src/entities/${aggregate}/${aggregate}.mock.ts`]

      expect(entity).toMatch(/extends EntityOf\(\w+Schema\)/u)
      expect(entity).not.toContain('Omit<')
      expect(mock).toMatch(/Partial<z\.infer<typeof \w+Schema>>/u)
    }
  })

  it('declares every constant in a constants file, and what the seed writes in its data file (PRJ-12)', () => {
    const outside = Object.entries(files)
      .filter(([path]) => path.endsWith('.ts') && !path.endsWith('.test.ts'))
      .filter(([path]) => !/\.(?:constants|seed\.data)\.ts$/u.test(path))
      .filter(([, source]) => /^export const [A-Z][A-Z0-9_]+\b/mu.test(source))
      .map(([path]) => path)

    expect(outside).toEqual([])
    expect(files['src/entities/otp/otp.constants.ts']).toContain(
      'export const MAX_OTP_ATTEMPTS = 5',
    )
    expect(files['src/entities/user/user.constants.ts']).toContain(
      'export const SIGN_IN_FAILURE_LIMIT = 5',
    )
    expect(files['src/entities/user/user.constants.ts']).toContain(
      'export const SIGN_IN_LOCK_MINUTES = 15',
    )
  })

  it('builds after the database and the OAuth clients, and references no contract package', () => {
    expect(files['tsconfig.build.json']).toContain(
      '../../packages/database/tsconfig.build.json',
    )
    expect(files['tsconfig.build.json']).toContain(
      '../../packages/oauth-clients/tsconfig.build.json',
    )
    expect(files['tsconfig.build.json']).not.toContain('packages/contract')
  })

  /** A use case takes a plain type: no schema, and no validation of its own. */
  it('leaves the operations with no zod', () => {
    const validating = Object.entries(files)
      .filter(([path]) => /^src\/(?:use-cases|orchestrators)\//u.test(path))
      .filter(([, source]) =>
        /^import (?!type )[^\n]*from 'zod'/mu.test(source),
      )
      .map(([path]) => path)

    expect(validating).toEqual([])
  })
})

describe('the operations', () => {
  const useCases = operationsOf('use-cases')
  const orchestrators = operationsOf('orchestrators')

  it('file every one under its context (PRJ-5)', () => {
    expect(useCases.length).toBeGreaterThan(40)
    expect(
      Object.keys(files).filter((path) =>
        /^src\/(?:use-cases|orchestrators)\/[\w-]+\/[\w-]+\.ts$/u.test(path),
      ),
    ).toEqual([])
  })

  /**
   * UC-8: context `c` owns table `c`, and the tables named `c_<x>` or `<x>_c`
   * — read without the domain prefix (`iam_role_permission` is `role_permission`).
   */
  it('injects only the tables of the use-case’s own context', () => {
    for (const path of useCases) {
      const context = (path.split('/')[2] ?? '').replace(/-/gu, '_')
      const foreign = injectedTables(files[path] ?? '').filter((prefixed) => {
        const table = prefixed.replace(/^iam_/u, '')

        return (
          table !== context &&
          !table.startsWith(`${context}_`) &&
          !table.endsWith(`_${context}`)
        )
      })

      expect(`${path}: ${foreign.join(', ')}`).toBe(`${path}: `)
    }
  })

  /** ARC-LAY-9: an orchestrator composes use-cases and reads no table of its own. */
  it('composes use-cases only in an orchestrator', () => {
    for (const path of useCases) {
      const folder = path
        .slice(0, path.lastIndexOf('/') + 1)
        .replace('src/', '@/')
      const others = [
        ...(files[path] ?? '').matchAll(
          /from '(@\/(?:use-cases|orchestrators)\/[^']+)'/gu,
        ),
      ].filter(([, module]) => !(module ?? '').startsWith(folder))

      expect(`${path} ${others.length}`).toBe(`${path} 0`)
    }

    for (const path of orchestrators) {
      expect(injectedTables(files[path] ?? '')).toEqual([])
      const folder = path
        .slice(0, path.lastIndexOf('/') + 1)
        .replace('src/', '@/')
      const otherOrchestrators = [
        ...(files[path] ?? '').matchAll(/from '(@\/orchestrators\/[^']+)'/gu),
      ].filter(([, module]) => !(module ?? '').startsWith(folder))

      expect(`${path} ${otherOrchestrators.length}`).toBe(`${path} 0`)
    }
  })

  it('tests each one beside it', () => {
    for (const path of [
      ...useCases,
      ...orchestrators,
    ]) {
      const stem = path.replace(/\.ts$/u, '')
      const tested = files[`${stem}.test.ts`] !== undefined

      expect(`${path} ${tested}`).toBe(`${path} true`)
    }
  })

  it('provides each one to the API', () => {
    const providers = files['src/support/iam.providers.ts'] ?? ''

    for (const path of [
      ...useCases,
      ...orchestrators,
    ]) {
      const name = /export class (\w+)/u.exec(files[path] ?? '')?.[1] ?? path

      expect(providers).toContain(`  ${name},`)
    }
  })

  /** PRJ-11: `support/` holds only the transversal — no function over a repository. */
  it('keeps every repository out of support/ but the seed', () => {
    expect(
      Object.entries(files)
        .filter(([path]) => path.startsWith('src/support/'))
        .filter(([path]) => !/\.(?:seed|test)\.ts$|\.test\.ts$/u.test(path))
        .filter(([, source]) =>
          /@InjectRepository\(|\bRepository</u.test(source),
        )
        .map(([path]) => path),
    ).toEqual([])
    expect(files['src/support/iam.related.ts']).toBeUndefined()
    expect(files['src/support/iam.sessions.ts']).toBeUndefined()
    expect(files['src/support/iam.sender.ts']).toBeUndefined()
  })
})

describe('the test setup (TST-3)', () => {
  it('lets a transactional method run as written in a unit case, declared once, and the config reads it', () => {
    expect(files['vitest.setup.ts']).toContain('passThroughTransactions()')
    expect(files['vitest.config.ts']).toContain("'./vitest.setup.ts',")
  })

  it("creates the run's database in the one config, for the database cases", () => {
    expect(files['vitest.config.ts']).toContain("'./vitest.global.ts',")
    expect(files['vitest.global.ts']).toContain(
      "import { testDatabase } from '@turystack/nestjs-testing/database'",
    )
    expect(
      Object.keys(files).filter((path) =>
        /(?:^|\/)vitest\.integration\.|\.integration\.test\.ts$/u.test(path),
      ),
    ).toEqual([])
  })

  it('leaves no spec standing in for Transactional', () => {
    const restated = Object.entries(files)
      .filter(([path]) => path.endsWith('.test.ts'))
      .filter(([, source]) => {
        const mocksTheLibrary = source.includes(
          "vi.mock(import('@turystack/nestjs-database')",
        )

        return mocksTheLibrary && /\bTransactional:/u.test(source)
      })
      .map(([path]) => path)

    expect(restated).toEqual([])
  })

  it('runs unit and database cases once, the floor on', () => {
    const manifest = JSON.parse(files['package.json'] ?? '{}') as {
      scripts: Record<string, string>
    }

    expect(manifest.scripts.test).toBe('vitest run')
    expect(manifest.scripts['test:coverage']).toBe('vitest run --coverage')
    expect(
      Object.keys(manifest.scripts).filter((name) =>
        /integration|collect|merge/u.test(name),
      ),
    ).toEqual([])
  })
})

describe('the permission catalogue', () => {
  const catalogue =
    files['src/entities/permission/permission.constants.ts'] ?? ''

  it('publishes the keys a route guards, from the domain index', () => {
    expect(files['src/index.ts']).toMatch(/\bPERMISSION,/u)
    expect(catalogue).toContain("read: 'console:profile.read',")
    expect(catalogue).toContain("update: 'backoffice:profile.update',")
  })

  it('lets a member change its own profile and found an organization, and nothing else it cannot read', () => {
    const roles = files['src/support/iam.seed.data.ts'] ?? ''

    expect(roles).toContain("const readsOnly = key.endsWith('.read')")
    expect(roles).toContain('const ownAccount = Role.isOwnAccountKey(key)')
    expect(roles).toContain('return readsOnly || ownAccount')
  })
})

describe('the seed', () => {
  /**
   * An audience added after the first seed brings keys the shipped roles in
   * the database do not hold yet; returning early on an existing role left
   * every person outside that surface.
   */
  it('converges an existing shipped role on the catalogue instead of skipping it', () => {
    const source = files['src/support/iam.seed.ts'] ?? ''
    const seed = source.slice(source.indexOf('private async seedRole('))

    expect(seed).toContain('existing ??')
    expect(seed).toContain('await this.grantMissing(')
    expect(source).toContain('const alreadyGranted = granted.has(permissionId)')
    expect(seed).not.toMatch(/if \(existing\) \{\s+return/u)
  })
})

describe('what leaves the domain', () => {
  it('asks for the code, the invitation and the notice with NotificationService, after the commit', () => {
    const senders = {
      'src/use-cases/invitation/create-invitation/create-invitation.use-case.ts':
        'invitationTopic',
      'src/use-cases/invitation/renew-invitation/renew-invitation.use-case.ts':
        'invitationTopic',
      'src/use-cases/otp/create-otp/create-otp.use-case.ts': 'codeTopic',
      'src/use-cases/user/change-user-email/change-user-email.use-case.ts':
        'emailChangedTopic',
    }

    for (const [path, topic] of Object.entries(senders)) {
      expect(files[path]).toContain(`this.notificationService.send(${topic}, {`)
    }

    expect(
      files[
        'src/use-cases/invitation/create-invitation/create-invitation.use-case.ts'
      ],
    ).toContain("this.configService.get('AUTH_APP_URL')")
  })

  it('declares each topic beside its template, mandatory, and lists them all', () => {
    for (const [name, id] of [
      [
        'code',
        'iam.code',
      ],
      [
        'email-changed',
        'iam.email_changed',
      ],
      [
        'invitation',
        'iam.invitation',
      ],
    ]) {
      const topic = files[`src/notifications/${name}.topic.ts`] ?? ''

      expect(topic).toContain(`id: '${id}',`)
      expect(topic).toContain('mandatory: true,')
      expect(files[`src/notifications/${name}.topic.test.ts`]).toBeDefined()
      expect(files[`src/notifications/emails/${name}.email.tsx`]).toBeDefined()
    }

    expect(files['src/index.ts']).toMatch(/\biamTopics\b/u)
    expect(files['src/index.ts']).toMatch(/\bIamNotificationRecipients\b/u)
    expect(files['src/index.ts']).toMatch(/\biamNotificationProviders\b/u)
  })

  it('keys each notification by its own fact (EVT-7)', () => {
    const source = (path: string) =>
      (files[`src/use-cases/${path}`] ?? '').replace(/\s+/gu, ' ')

    // The sign-in or confirmation code: the OTP row the request created.
    expect(source('otp/create-otp/create-otp.use-case.ts')).toContain(
      'eventIdentifier(otpCreated.otp_id)',
    )
    // The invitation: its id and persisted updated_at, so a resend mails again.
    expect(
      source('invitation/create-invitation/create-invitation.use-case.ts'),
    ).toMatch(
      /eventIdentifier\( ?invitationCreated\.invitation_id, invitationCreated\.updated_at,? ?\)/u,
    )
    expect(
      source('invitation/renew-invitation/renew-invitation.use-case.ts'),
    ).toContain(
      'eventIdentifier(invitationRenewed.invitation_id, invitationRenewed.updated_at)',
    )
    // The change notice: one request for both addresses, each its own delivery.
    expect(
      source('user/change-user-email/change-user-email.use-case.ts'),
    ).toContain(
      'eventIdentifier(userEmailChanged.user_id, userEmailChanged.updated_at)',
    )
  })

  it('builds every e-mail from the lib’s blocks, every key it reads in the copy of every locale', () => {
    const templates = Object.entries(files).filter(([path]) =>
      path.endsWith('.email.tsx'),
    )
    const leaf = (key: string): unknown =>
      key
        .split('.')
        .slice(1)
        .reduce<unknown>(
          (node, segment) =>
            (node as Record<string, unknown> | undefined)?.[segment],
          IAM_EMAIL_COPY,
        )

    expect(templates).toHaveLength(6)

    for (const [path, source] of templates) {
      expect(source, path).toContain('<EmailHeading>')
      expect(source, path).toContain('preview: (t')
      expect(source, path).not.toMatch(/<(?:p|div|a|h1)[\s>]/u)

      const keys = [
        ...source.matchAll(/\bt(?:\.rich)?\('(iam\.emails\.[\w.]+)'/gu),
      ].map((match) => match[1] ?? '')

      expect(keys.length, path).toBeGreaterThan(2)

      for (const key of keys) {
        expect(Object.keys(leaf(key) ?? {}).sort(), `${path}: ${key}`).toEqual(
          [
            ...SUPPORTED_LOCALES,
          ].sort(),
        )
      }
    }

    expect(files['src/notifications/emails/invitation.email.tsx']).toContain(
      '<EmailButton',
    )
    expect(files['src/notifications/emails/code.email.tsx']).toContain(
      '<EmailCode>',
    )
  })

  it('words the layout with the keys @turystack/nestjs-notifications reads, in every locale', () => {
    const layout = EMAIL_LAYOUT_COPY.layout as Record<
      string,
      Record<string, string>
    >

    // EMAIL_LAYOUT_KEYS of @turystack/nestjs-notifications: `email.layout.<key>`.
    expect(Object.keys(layout).sort()).toEqual([
      'automatic',
      'environment',
      'signature',
    ])
    expect(layout.environment?.['pt-br']).toBe(
      'Ambiente de teste ({stage}): este e-mail não é um comunicado real de {brand}.',
    )
    expect(layout.automatic?.['pt-br']).toBe(
      'Esta é uma mensagem automática, não responda este e-mail.',
    )
    expect(layout.signature?.['pt-br']).toBe('Equipe {brand}')

    for (const copy of Object.values(layout)) {
      expect(Object.keys(copy).sort()).toEqual(
        [
          ...SUPPORTED_LOCALES,
        ].sort(),
      )
    }
  })

  /** Item 19: no SMS channel until a transport exists. */
  it('sends by e-mail only', () => {
    expect(
      Object.entries(files)
        .filter(([path]) => !path.endsWith('.test.ts'))
        .filter(([, source]) => source.includes("'sms'"))
        .map(([path]) => path),
    ).toEqual([])
  })

  /** Item 18: every sign-up founds an organization. */
  it('signs nobody up without an organization', () => {
    const signUp =
      files['src/orchestrators/user/sign-up/sign-up.orchestrator.ts'] ?? ''

    expect(signUp).toContain('await this.createOrganizationUseCase.execute(')
    expect(signUp).toContain('await this.createMembershipUseCase.execute(')
    // Who already has an account founds one too.
    expect(signUp).toMatch(/const user = account\s+\?/u)
  })
})
