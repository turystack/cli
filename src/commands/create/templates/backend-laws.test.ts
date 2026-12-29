import { describe, expect, it } from 'vitest'

import { type Features, featuresOf } from '../questions/features.js'
import { generateApiFiles } from './api.js'
import { generateContractFiles } from './contract.js'
import { generateIamFiles } from './iam.js'

// The fullest shape: every table, route and permission the model has.
const WORKSPACES = featuresOf({
  invite_scope: 'workspaces',
  tenancy: 'workspaces',
})

/**
 * The laws every generated backend file keeps, read off the source `create`
 * writes: the API, the IAM domain and the contract, with every audience it
 * is born with. A template that breaks one fails here, before a project is
 * generated from it.
 */
const AUDIENCES = [
  'console',
  'backoffice',
]

function backendOf(features: Features, audiences: string[]) {
  const api = generateApiFiles({
    audiences,
    baseLocale: 'pt-br',
    dependencies: {},
    devDependencies: {},
    features,
    instance: 54_321,
    locales: [
      'pt-br',
      'en',
    ],
    name: 'api',
    project: 'acme',
    scope: '@acme',
  })
  const iam = generateIamFiles({
    dependencies: {},
    devDependencies: {},
    features,
    scope: '@acme',
  })
  const contract = generateContractFiles({
    audiences,
    features,
    locales: [
      'pt-br',
      'en',
    ],
    project: 'acme',
    scope: '@acme',
  })
  const sources = [
    ...Object.entries(api).map(([path, text]) => [
      `apps/api/${path}`,
      text,
    ]),
    ...Object.entries(iam).map(([path, text]) => [
      `domains/iam/${path}`,
      text,
    ]),
    ...Object.entries(contract.api).map(([path, text]) => [
      `apps/api/${path}`,
      text,
    ]),
    ...Object.entries(contract.domain).map(([path, text]) => [
      `domains/iam/${path}`,
      text,
    ]),
  ].filter(([path]) => /\.ts$/u.test(path ?? '')) as [
    string,
    string,
  ][]

  return {
    api,
    contract,
    iam,
    sources,
  }
}

const { api, contract, iam, sources } = backendOf(WORKSPACES, AUDIENCES)

/** What the shapes with less write, each file named by its shape. */
const otherShapes = [
  {
    audiences: AUDIENCES,
    tenancy: 'organizations' as const,
  },
  {
    audiences: [
      'customer',
      'backoffice',
    ],
    tenancy: 'users' as const,
  },
].flatMap(({ audiences, tenancy }) =>
  backendOf(
    featuresOf({
      tenancy,
    }),
    audiences,
  ).sources.map(
    ([path, source]): [
      string,
      string,
    ] => [
      `${tenancy}: ${path}`,
      source,
    ],
  ),
)
const everyShape = [
  ...sources,
  ...otherShapes,
]

/**
 * The source with every comment, string and template literal blanked, so a
 * word inside text is never read as code. Positions are kept.
 */
function codeOf(source: string): string {
  let code = ''
  let index = 0

  while (index < source.length) {
    const character = source[index] as string
    const next = source[index + 1]

    if (character === '/' && next === '/') {
      const end = source.indexOf('\n', index)
      const stop = end === -1 ? source.length : end

      code += ' '.repeat(stop - index)
      index = stop
      continue
    }

    if (character === '/' && next === '*') {
      const end = source.indexOf('*/', index + 2) + 2

      code += source.slice(index, end).replace(/[^\n]/gu, ' ')
      index = end
      continue
    }

    if (character === "'" || character === '"' || character === '`') {
      let end = index + 1

      while (end < source.length && source[end] !== character) {
        end += source[end] === '\\' ? 2 : 1
      }

      code += `${character}${source.slice(index + 1, end).replace(/[^\n]/gu, ' ')}${character}`
      index = end + 1
      continue
    }

    code += character
    index += 1
  }

  return code
}

/** The text between the parenthesis at `open` and the one closing it. */
function balanced(code: string, open: number): string {
  let depth = 0

  for (let index = open; index < code.length; index += 1) {
    if (code[index] === '(') {
      depth += 1
    }

    if (code[index] === ')') {
      depth -= 1

      if (depth === 0) {
        return code.slice(open + 1, index)
      }
    }
  }

  return code.slice(open + 1)
}

/** A call: a name, a member, a closing bracket or an `?.` right before `(`. */
const CALL = /(?:[\w$\])]|\?\.)\s*\(/u

/**
 * Where a call sits inside a condition: the test of an `if`, a `while` or a
 * ternary, or either side of `&&` / `||`. The operands of `&&` and `||` are
 * read up to the nearest boundary a condition does not cross.
 */
function callsInConditions(source: string): string[] {
  const code = codeOf(source)
  const found: string[] = []
  const lineOf = (index: number) => code.slice(0, index).split('\n').length

  for (const match of code.matchAll(/\b(?:if|while)\s*\(/gu)) {
    const open = (match.index ?? 0) + match[0].length - 1
    const condition = balanced(code, open)
    const conditionCalls = CALL.test(condition)

    if (conditionCalls) {
      found.push(`line ${lineOf(open)}: ${match[0]}${condition.trim()})`)
    }
  }

  for (const match of code.matchAll(/&&|\|\||(?<![?.])\?(?![.?:])/gu)) {
    const at = match.index ?? 0
    const ternary = match[0] === '?'
    let start = at

    for (let depth = 0; start > 0; start -= 1) {
      const character = code[start - 1] as string

      if (character === ')' || character === ']') {
        depth += 1
      } else if (character === '(' || character === '[') {
        if (depth === 0) {
          break
        }

        depth -= 1
      } else if (depth === 0) {
        const isBoundary = /[=,;{:?\n]/u.test(character)

        if (!isBoundary) {
          continue
        }

        if (character === '=') {
          const isComparison = /[=!<>]/u.test(code[start - 2] ?? '')

          if (isComparison) {
            continue
          }
        }

        if (character === '=' && code[start] === '=') {
          continue
        }

        if (character === '\n') {
          const continuedBelow = /^\s*(?:&&|\|\|)/u.test(code.slice(start))

          if (continuedBelow) {
            continue
          }

          const continuedAbove = /(?:&&|\|\||!|\()\s*$/u.test(
            code.slice(0, start - 1),
          )

          if (continuedAbove) {
            continue
          }
        }

        break
      }
    }

    let end = at + match[0].length

    for (let depth = 0; !ternary && end < code.length; end += 1) {
      const character = code[end] as string

      if (character === '(' || character === '[' || character === '{') {
        depth += 1
      } else if (character === ')' || character === ']' || character === '}') {
        if (depth === 0) {
          break
        }

        depth -= 1
      } else if (depth === 0) {
        const isBoundary = /[,;?:\n]/u.test(character)

        if (!isBoundary) {
          continue
        }

        if (character === '\n') {
          const continuedBelow = /^\s*(?:&&|\|\|)/u.test(code.slice(end))

          if (continuedBelow) {
            continue
          }

          const continuedAbove = /(?:&&|\|\||!|\()\s*$/u.test(
            code.slice(at, end),
          )

          if (continuedAbove) {
            continue
          }
        }

        break
      }
    }

    const operands = code.slice(start, ternary ? at : end)

    // A function written inside the condition is its own scope: its body is
    // read where it stands, not as part of this test.
    const declaresFunction = /=>|\bfunction\b/u.test(operands)

    if (declaresFunction) {
      continue
    }

    const operandsCall = CALL.test(operands)

    if (operandsCall) {
      found.push(`line ${lineOf(at)}: ${operands.trim().replace(/\s+/gu, ' ')}`)
    }
  }

  return found
}

describe('a call never sits inside a condition (Extract Variable)', () => {
  it('finds one when it is there — the check is not blind', () => {
    expect(
      callsInConditions(`if (!(await otp.verifyCode(input.code))) {\n}`),
    ).toHaveLength(1)
    expect(callsInConditions(`const x = a.isActive() && b\n`)).toHaveLength(1)
    expect(callsInConditions(`return found() ? 'a' : 'b'\n`)).toHaveLength(1)
    expect(
      callsInConditions(
        `const valid = await otp.verifyCode(code)\nif (!valid) {\n}`,
      ),
    ).toEqual([])
  })

  it.each(everyShape)('holds in %s', (_path, source) => {
    expect(callsInConditions(source)).toEqual([])
  })
})

/**
 * Repository<'iam_role_permission'> → rolePermissionRepository: the domain
 * prefix names the table, not the entity (`TAB-2`).
 */
function repositoryName(table: string): string {
  return `${table.replace(/^iam_/u, '').replace(/_([a-z])/gu, (_match, letter: string) => letter.toUpperCase())}Repository`
}

const SERVICE_NAMES: Record<string, string> = {
  AuthRateLimit: 'authRateLimit',
  ClockService: 'clockService',
  I18nService: 'i18nService',
  IamLinks: 'iamLinks',
  IamSender: 'iamSender',
  OAuthService: 'oauthService',
  OAuthSessionService: 'oauthSessionService',
  RateLimitService: 'rateLimitService',
  SocialAuthService: 'socialAuthService',
}

describe('names are never abbreviated', () => {
  it.each(everyShape)('injects with the whole name in %s', (_path, source) => {
    const wrong = [
      ...source.matchAll(
        /private readonly (\w+): (?:Repository<'(\w+)'>|(\w+))/gu,
      ),
    ].flatMap(([line, name, table, type]) => {
      const expected = table
        ? repositoryName(table)
        : SERVICE_NAMES[type as string]

      return expected && expected !== name
        ? [
            line,
          ]
        : []
    })

    expect(wrong).toEqual([])
  })

  it.each(everyShape)('declares no short-hand name in %s', (_path, source) => {
    expect(shortNames(source)).toEqual([])
  })

  it('finds one when it is there — the check is not blind', () => {
    expect(shortNames('const tx = flow.transactionId\n')).toHaveLength(1)
    expect(shortNames('} catch (err) {\n')).toHaveLength(1)
    expect(shortNames('items.map((i) => i.id)\n')).toHaveLength(1)
    expect(shortNames('send({ email, tx: flow.transactionId })\n')).toEqual([])
  })
})

/** A declared, caught or passed name from the list of abbreviations. */
function shortNames(source: string): string[] {
  const code = codeOf(source)
  const SHORT = '(?:req|res|ctx|err|e|opts|cfg|tx|i)'
  // A declaration, a parameter, a caught error, an argument: never a key
  // of an object literal, which is the wire's own spelling.
  const declared = new RegExp(
    [
      `\\b(?:const|let)\\s+${SHORT}\\b`,
      `catch\\s*\\(\\s*${SHORT}\\s*\\)`,
      `\\(\\s*${SHORT}\\s*[:,)]`,
      `\\b${SHORT}\\s*=>`,
      `,\\s*${SHORT}\\s*[,)]`,
    ].join('|'),
    'gu',
  )

  return code.match(declared) ?? []
}

describe('test helpers come from the libraries that own them', () => {
  const specs = sources.filter(([path]) => path.endsWith('.test.ts'))

  it('writes no local test-utils file', () => {
    expect(sources.filter(([path]) => /test-utils\.ts$/u.test(path))).toEqual(
      [],
    )
  })

  it.each(specs)(
    'fakes no repository or clock by hand in %s',
    (_path, source) => {
      expect(source).not.toMatch(/function fake\b/u)
      expect(source).not.toMatch(/as (?:unknown as )?ClockService/u)
      expect(source).not.toMatch(/as unknown as Repository</u)
    },
  )

  it('reads the fakes from the libraries', () => {
    const joined = specs.map(([, source]) => source).join('\n')

    expect(joined).toContain("from '@turystack/nestjs-database/testing'")
    expect(joined).toContain("from '@turystack/nestjs-context/testing'")
  })
})

describe('the controllers', () => {
  const controllers = Object.keys(api).filter((path) =>
    path.endsWith('.controller.ts'),
  )
  const contracts = Object.keys(contract.api).filter((path) =>
    path.endsWith('.controller.contract.ts'),
  )

  it('each lives in a folder of its own resource', () => {
    expect(controllers.length).toBeGreaterThan(20)
    expect(
      controllers.filter(
        (path) =>
          !/^src\/controllers\/[a-z-]+\/[a-z-]+\/([a-z-]+)\/\1\.controller\.ts$/u.test(
            path,
          ),
      ),
    ).toEqual([])
  })

  it('each is proved end to end, never by a unit spec, its E2E mirrored under e2e/', () => {
    expect(
      Object.keys(api).filter((path) => path.endsWith('.controller.test.ts')),
    ).toEqual([])
    expect(
      controllers.filter(
        (path) =>
          !(
            path.replace(
              /^src\/controllers\/([^/]+)\/([^/]+)\/([^/]+)\/.*$/u,
              'e2e/$1/$2/$3.e2e.test.ts',
            ) in api
          ),
      ),
    ).toEqual([])
  })

  it('leave the coverage to the business scope, which the preset reads', () => {
    expect(api['vitest.config.ts']).not.toContain('coverage')
  })

  it("keep the local target's setup at the root of the package", () => {
    expect(api['vitest.e2e.local.ts']).toBeDefined()
    expect(
      Object.keys(api).filter((path) => {
        const isSetup = /\.(?:setup|global|local)\.ts$/u.test(path)

        if (!isSetup) {
          return false
        }

        return path.includes('/')
      }),
    ).toEqual([])
    expect(api['vitest.e2e.config.ts']).toContain(
      "localSetup: './vitest.e2e.local.ts'",
    )
  })

  it.each(
    controllers.map((path) => [
      path,
      api[path] ?? '',
    ]),
  )('build no schema of their own: %s', (_path, source) => {
    expect(codeOf(source)).not.toMatch(/\bz\./u)
    expect(source).not.toMatch(/from 'zod'/u)
  })

  it('each has its route contract beside it, and each contract a controller (CTL-12)', () => {
    const mirrorOf = (path: string) =>
      path.replace(/\.controller\.ts$/u, '.controller.contract.ts')

    expect(contracts.length).toBe(controllers.length)
    expect(
      controllers.filter((path) => !contracts.includes(mirrorOf(path))),
    ).toEqual([])
  })
})

describe('the contract', () => {
  const files = Object.entries({
    ...contract.api,
    ...contract.domain,
  }).filter(([path]) => {
    const isTypeScript = path.endsWith('.ts')

    if (!isTypeScript) {
      return false
    }

    const isTest = path.endsWith('.test.ts')

    return !isTest
  })

  /**
   * Which aggregate owns an id, and the prefix its ids carry:
   * `organization_id` → its entity schema in the domain, `org_…`.
   */
  const OWNERS: Record<
    string,
    {
      path: string
      prefix: string
    }
  > = Object.fromEntries(
    [
      [
        'invitation',
        'ivt',
      ],
      [
        'membership',
        'mbr',
      ],
      [
        'organization',
        'org',
      ],
      [
        'otp',
        'otp',
      ],
      [
        'permission',
        'prm',
      ],
      [
        'role',
        'rol',
      ],
      [
        'session',
        'ses',
      ],
      [
        'user',
        'usr',
      ],
      [
        'user_social_identity',
        'usi',
      ],
      [
        'workspace',
        'wks',
      ],
    ].map(([aggregate, prefix]) => {
      const folder = (aggregate as string).replaceAll('_', '-')

      return [
        `${aggregate}_id`,
        {
          path: `src/entities/${folder}/${folder}.schema.ts`,
          prefix: prefix as string,
        },
      ]
    }),
  )

  it('defines each id once, in the schema of its aggregate, as a prefixed id', () => {
    const literal = files.flatMap(([path, source]) =>
      [
        ...source.matchAll(/^\s+(\w+_id): (z\.\w+|PrefixedIdSchema)\(/gmu),
      ].flatMap(([, field, kind]) =>
        OWNERS[field as string]?.path === path && kind === 'PrefixedIdSchema'
          ? []
          : [
              `${path}: ${field}: ${kind}()`,
            ],
      ),
    )

    expect(literal).toEqual([])

    for (const [field, owner] of Object.entries(OWNERS)) {
      expect(iam[owner.path]).toMatch(
        new RegExp(
          `\\n\\s+${field}: PrefixedIdSchema\\('${owner.prefix}'\\)`,
          'u',
        ),
      )
    }
  })

  it('reads a one-time code and the OAuth wire from the libraries', () => {
    const joined = files.map(([, source]) => source).join('\n')

    expect(joined).not.toMatch(/\.length\(6\)/u)
    expect(joined).toContain('OtpCodeSchema()')
    expect(joined).not.toMatch(/\btx: z\./u)
    expect(joined).not.toMatch(/redirect_to: z\./u)
    expect(joined).toContain('response: nextActionResponseSchema,')
    expect(joined).toContain("from '@turystack/nestjs-oauth/contract'")
  })
})

describe('the IAM domain', () => {
  it('composes use-cases only in an orchestrator (ARC-LAY-9)', () => {
    // A spec may build its fixtures with any operation; the operation itself never calls one.
    const useCases = Object.entries(iam).filter(
      ([path]) =>
        /^src\/use-cases\/.+\.ts$/u.test(path) && !/\.test\.ts$/u.test(path),
    )

    expect(
      useCases.flatMap(([path, source]) =>
        [
          // A value import: reusing another operation's input type is not a call.
          ...source.matchAll(
            /^import (?!type )(?:\{[^}]*\}|\w+) from '@\/use-cases\/([a-z-]+\/[a-z-]+)\//gmu,
          ),
        ]
          .filter(([, folder]) => !path.startsWith(`src/use-cases/${folder}/`))
          .map(([line]) => `${path}: ${line}`),
      ),
    ).toEqual([])
    expect(
      iam['src/orchestrators/user/sign-up/sign-up.orchestrator.ts'],
    ).toContain('CreateOrganizationUseCase')
    expect(
      iam[
        'src/orchestrators/user/sign-in-with-provider/sign-in-with-provider.orchestrator.ts'
      ],
    ).toContain('CreateOrganizationUseCase')
  })

  /**
   * A type the domain declares for itself reuses the schema's or the entity's
   * field: an id spelled `string` again is the drift the contract cannot see.
   */
  it('derives every id and key of an input from the entity or the contract', () => {
    const types = Object.entries(iam).filter(([path]) =>
      /\.types\.ts$/u.test(path),
    )

    expect(
      types.flatMap(([path, source]) =>
        [
          ...source.matchAll(
            /^\s+(\w+_id|permissions|account|client|method)\??: (?:readonly )?(?:string|'[^']+'(?: \| '[^']+')+)(?:\[\])?$/gmu,
          ),
        ].map(([line]) => `${path}: ${line.trim()}`),
      ),
    ).toEqual([])
  })
})

/**
 * Who may enter which audience is decided on the server, not by what a
 * screen hides: sign-up founds a customer organization, so an operation that
 * founds one asks the authorization in progress first, and a sign-in to the
 * platform's client refuses a person with no platform membership.
 */
describe('the audiences a sign-in may reach (roadmap 33, items 20–21)', () => {
  const orchestrators = () =>
    Object.entries(iam).filter(
      ([path]) =>
        /^src\/orchestrators\/.+\.ts$/u.test(path) &&
        !/\.test\.ts$/u.test(path),
    )

  it('admits an account before opening it with an organization, in every orchestrator that does both', () => {
    const founders = orchestrators().filter(
      ([, source]) =>
        /this\.createOrganizationUseCase\.execute\(/u.test(source) &&
        /this\.createUserUseCase\.execute\(/u.test(source),
    )
    const found = founders.flatMap(([path, source]) => {
      const admitted = source.indexOf('this.verifySignUpClientUseCase.execute(')
      const registered = source.indexOf('this.createUserUseCase.execute(')

      return admitted === -1 || (registered !== -1 && admitted > registered)
        ? [
            path,
          ]
        : []
    })

    expect(founders.length).toBeGreaterThanOrEqual(2)
    expect(found).toEqual([])
  })

  it('refuses the platform to a person with no platform membership when the sign-in resolves', () => {
    const resolve =
      iam[
        'src/use-cases/membership/get-sign-in-scope/get-sign-in-scope.use-case.ts'
      ] ?? ''

    expect(resolve).toContain('Membership.checkIfAdmits(scopes, kind)')
    expect(iam['src/entities/membership/membership.entity.ts']).toMatch(
      /kind === 'platform'[\s\S]*?throw new iamExceptions\.operatorRequired\(\)/u,
    )
  })

  it('holds every organization a session is scoped to against the client that asked', () => {
    const completing = orchestrators().filter(([, source]) =>
      /this\.completeAuthorizationUseCase\.execute\(/u.test(source),
    )
    const joining = orchestrators().filter(([, source]) =>
      /this\.claimInvitationUseCase\.execute\(/u.test(source),
    )
    const direct = Object.entries(api).filter(
      ([path, source]) =>
        /^src\/controllers\//u.test(path) &&
        source.includes('this.oauthService.completeAuthorization('),
    )
    const switching = Object.entries(api).filter(
      ([path, source]) =>
        /^src\/controllers\//u.test(path) &&
        source.includes('this.switchSessionOrchestrator.execute('),
    )
    const found = [
      ...completing
        .filter(
          ([, source]) =>
            !/this\.(getSignInScopeUseCase|getMembershipScopeUseCase)\.execute\(/u.test(
              source,
            ),
        )
        .map(([path]) => `${path}: completes with a scope no kind filtered`),
      ...joining
        .filter(([, source]) => {
          const admitted = source.indexOf(
            'this.verifyOrganizationAdmissionUseCase.execute(',
          )
          const joined = source.indexOf('this.createMembershipUseCase.execute(')

          return admitted === -1 || admitted > joined
        })
        .map(
          ([path]) =>
            `${path}: joins before the client is held to the organization`,
        ),
      ...direct.map(
        ([path]) => `${path}: completes outside the operation that admits`,
      ),
      ...switching
        .filter(
          ([path, source]) =>
            !path.startsWith('src/controllers/console/') ||
            !source.includes("organization_kind: 'customer'"),
        )
        .map(([path]) => `${path}: switches outside the console's own kind`),
    ]

    expect(completing.length).toBeGreaterThanOrEqual(2)
    expect(joining.length).toBeGreaterThanOrEqual(1)
    expect(found).toEqual([])
    expect(
      iam[
        'src/use-cases/organization/verify-organization-admission/verify-organization-admission.use-case.ts'
      ],
    ).toContain('organization.checkIfServedBy(kind)')
    expect(iam['src/entities/organization/organization.entity.ts']).toMatch(
      /this\.kind === kind[\s\S]*?throw new iamExceptions\.organizationOutsideClient\(\)/u,
    )
  })

  it('founds an organization only through a client of customer organizations', () => {
    expect(
      iam[
        'src/use-cases/session/verify-sign-up-client/verify-sign-up-client.use-case.ts'
      ],
    ).toContain('Organization.checkIfFoundableThrough(kind)')
    expect(iam['src/entities/organization/organization.entity.ts']).toMatch(
      /kind === 'customer'[\s\S]*?throw new iamExceptions\.signUpClosed\(\)/u,
    )
  })
})

describe('human text names the product as its brand does', () => {
  it('says the API is healthy as the product is called', () => {
    expect(api['src/main.ts']).toContain(
      'healthMessage: `${brand.name} is healthy`',
    )
    expect(api['src/main.ts']).toContain("import { brand } from '@acme/brand'")
  })
})
