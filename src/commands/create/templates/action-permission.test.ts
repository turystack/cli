import { describe, expect, it } from 'vitest'

import { featuresOf } from '../questions/features.js'
import { generateApiFiles } from './api.js'
import { iamDomainSources } from './iam/sources.js'

const EVERY_SIGN_IN = [
  'password',
  'google',
  'email_code',
] as const

const FORMS = {
  organizations: [
    'console',
    'backoffice',
  ],
  users: [
    'customer',
    'backoffice',
  ],
  workspaces: [
    'console',
    'backoffice',
  ],
} as const

type Tenancy = keyof typeof FORMS

type ActionRoute = {
  method: string
  path: string
  permission: string
}

function featuresFor(tenancy: Tenancy) {
  return featuresOf({
    sign_in: [
      ...EVERY_SIGN_IN,
    ],
    tenancy,
  })
}

/** Every route of the API that asks for a permission, read off its controllers. */
function routesOf(tenancy: Tenancy): ActionRoute[] {
  const files = generateApiFiles({
    audiences: [
      ...FORMS[tenancy],
    ],
    baseLocale: 'pt-br',
    dependencies: {},
    devDependencies: {},
    features: featuresFor(tenancy),
    instance: 54_321,
    locales: [
      'pt-br',
      'en',
    ],
    name: 'api',
    project: 'acme',
    scope: '@acme',
  })

  return Object.entries(files)
    .filter(([path]) => path.endsWith('.controller.ts'))
    .flatMap(([file, source]) =>
      source
        .split(/(?=^ {2}@ACL\()/mu)
        .slice(1)
        .map((block) => ({
          method: /\bmethod: '(?<method>\w+)'/u.exec(block)?.groups?.method,
          path: `${file} ${/\bpath: '(?<path>[^']+)'/u.exec(block)?.groups?.path}`,
          permission: /PERMISSION\.(?<permission>[\w.]+)/u.exec(block)?.groups
            ?.permission,
        }))
        .map(({ method, path, permission }) => {
          if (method === undefined || permission === undefined) {
            throw new Error(`${path} was not read whole`)
          }

          return {
            method,
            path,
            permission: permission.replace('.', ':'),
          }
        }),
    )
}

describe.each(Object.keys(FORMS) as Tenancy[])(
  'the permission of each action, with tenancy "%s"',
  (tenancy) => {
    const routes = routesOf(tenancy)
    const writes = routes.filter(({ method }) => method !== 'GET')

    it('is never shared by two writes', () => {
      const permissions = writes.map(({ permission }) => permission)
      const shared = writes.filter(
        ({ permission }) =>
          permissions.indexOf(permission) !==
          permissions.lastIndexOf(permission),
      )

      expect(writes.length).toBeGreaterThan(10)
      expect(shared).toEqual([])
    })

    it('is not a reading key', () => {
      expect(
        writes.filter(({ permission }) => /\.(?:list|read)$/u.test(permission)),
      ).toEqual([])
    })

    it('is in the catalogue a role is built from', () => {
      const catalogue = Object.entries(
        iamDomainSources('@acme', featuresFor(tenancy)),
      ).find(([path]) => path.endsWith('/permission.constants.ts'))?.[1]

      expect(
        routes.filter(
          ({ permission }) => !catalogue?.includes(`'${permission}'`),
        ),
      ).toEqual([])
    })
  },
)
