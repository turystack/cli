import { describe, expect, it } from 'vitest'

import { DEFAULT_FEATURES, featuresOf } from '../questions/features.js'
import { generateWebUiSourceFiles } from './web-ui-sources.js'

function generate(
  locales: ('en' | 'pt-br' | 'es')[] = [
    'pt-br',
    'en',
  ],
) {
  return generateWebUiSourceFiles({
    baseLocale: locales[0] ?? 'en',
    features: DEFAULT_FEATURES,
    locales,
    project: 'acme',
    scope: '@acme',
  })
}

/** A component of the package: a `.tsx` that is not a spec. */
function isComponentSource(path: string): boolean {
  const isComponentFile = path.endsWith('.tsx')

  if (!isComponentFile) {
    return false
  }

  const isTest = path.endsWith('.test.tsx')

  return !isTest
}

/** Whether a screen piece is there: neither the client's entry nor the one a spec answers with. */
function isPiece(path: string): boolean {
  return !path.startsWith('src/client/') && !path.startsWith('src/testing/')
}

const ACCOUNT = 'src/features/account/components'
const APPLICATION = 'src/features/application/components'

const PIECES = [
  [
    'ApplicationLocaleSwitcher',
    `${APPLICATION}/application-locale-switcher`,
  ],
  [
    'UserAccount',
    `${ACCOUNT}/user-account`,
  ],
  [
    'UserAccountDeletionCard',
    `${ACCOUNT}/user-account-deletion-card`,
  ],
  [
    'UserAccountMenu',
    `${ACCOUNT}/user-account-menu`,
  ],
  [
    'UserAccountSettings',
    `${ACCOUNT}/user-account-settings`,
  ],
  [
    'UserContactSetting',
    `${ACCOUNT}/user-contact-setting`,
  ],
  [
    'UserEmailSetting',
    `${ACCOUNT}/user-email-setting`,
  ],
  [
    'UserNameSetting',
    `${ACCOUNT}/user-name-setting`,
  ],
  [
    'UserPasswordSetting',
    `${ACCOUNT}/user-password-setting`,
  ],
  [
    'UserSessionList',
    `${ACCOUNT}/user-session-list`,
  ],
  [
    'UserTimeZoneSetting',
    `${ACCOUNT}/user-time-zone-setting`,
  ],
] as const

describe('the pieces of packages/web-ui', () => {
  const files = generate()

  it.each(PIECES)(
    'ships %s in %s, with its types, its spec and its barrel beside it',
    (name, folder) => {
      const component = folder.split('/').at(-1) ?? ''
      const subject = folder.split('/').slice(0, 3).join('/')

      expect(files[`${folder}/${component}.tsx`]).toContain(
        `export function ${name}(`,
      )
      expect(files[`${folder}/${component}.types.ts`]).toContain(
        `export type ${name}Props`,
      )
      expect(files[`${folder}/${component}.test.tsx`]).toBeDefined()
      expect(files[`${subject}/index.ts`]).toContain(
        `export * from '@/${folder.slice('src/'.length)}/index.js'`,
      )
    },
  )

  it('lays the tree out as the apps do: subjects, layouts, support, client, testing', () => {
    const roots = new Set(
      Object.keys(files).map((path) => path.split('/').slice(0, 2).join('/')),
    )

    expect(
      [
        ...roots,
      ].sort(),
    ).toEqual([
      'src/client',
      'src/features',
      'src/hooks',
      'src/index.ts',
      'src/layouts',
      'src/register.test.ts',
      'src/register.ts',
      'src/support',
      'src/testing',
      'src/ui',
    ])
    expect(Object.keys(files).some((path) => path.includes('/utils/'))).toBe(
      false,
    )
  })

  it('exports each subject, the shell, the support and the registered types; the client is its own entry', () => {
    const barrel = files['src/index.ts'] ?? ''

    expect(barrel).toContain("export * from '@/features/account/index.js'")
    expect(barrel).toContain("export * from '@/features/application/index.js'")
    expect(barrel).toContain(
      "export * from '@/layouts/application-shell/index.js'",
    )
    expect(barrel).toContain("export * from '@/support/report-error/index.js'")
    expect(barrel).toContain("export type * from '@/register.js'")
    expect(barrel).toContain(
      "export * from '@/layouts/user-account-with-language/index.js'",
    )
    expect(
      files[
        'src/layouts/user-account-with-language/user-account-with-language.tsx'
      ],
    ).toContain('export function UserAccountWithLanguage(')
    expect(
      files[
        'src/layouts/user-account-with-language/user-account-with-language.test.tsx'
      ],
    ).toBeDefined()
    expect(barrel).not.toContain('client')
    expect(files['src/client/index.ts']).toContain(
      "export * from '@/client/site-config/index.js'",
    )
    expect(files['src/testing/index.ts']).toContain(
      "export * from '@/testing/api-answers/index.js'",
    )
  })

  it('takes the app’s types through Register, with a minimum each must hold', () => {
    const register = files['src/register.ts'] ?? ''

    expect(register).toContain(
      'export interface Register extends Registration {}',
    )
    expect(register).toContain('export type BaseProfile = {')
    expect(register).toContain(
      "export type UserProfile = Registered<'profile', BaseProfile>",
    )
    expect(register).toContain("declare module '@acme/web-ui' {")
    expect(register).toContain('RegisteredTypeMismatch<Key>')
  })

  it('no longer ships the account port, the profile read nor an SDK of its own', () => {
    const paths = Object.keys(files)

    for (const gone of [
      'user-account-api',
      'user-profile-query',
      'user-profile-loaded',
      '~sdk',
      'react-query-sdk',
    ]) {
      expect(
        paths.filter((path) => path.includes(gone)),
        gone,
      ).toEqual([])
    }
  })

  /** Item 26: no piece asks the API, its cache or the router. */
  it('never imports the SDK, the client, the cache or the router in a piece', () => {
    for (const [path, source] of Object.entries(files)) {
      if (!isPiece(path)) {
        continue
      }

      expect(source, path).not.toMatch(
        /from '(?:[^']*~sdk[^']*|axios|@tanstack\/react-query|@tanstack\/react-router|@acme\/oauth-clients[^']*)'/u,
      )
      expect(source, path).not.toMatch(/\bfetch\(/u)
    }
  })

  /** Item 26: a write event returns a promise, and the piece shows it pending. */
  it('hands every write back as an event that returns a promise', () => {
    expect(
      files[`${ACCOUNT}/user-name-setting/user-name-setting.types.ts`],
    ).toContain(
      'onUpdateProfile: (change: UserProfileChange) => Promise<unknown>',
    )
    expect(
      files[`${ACCOUNT}/user-password-setting/user-password-setting.types.ts`],
    ).toContain(
      'onChangePassword: (change: UserPasswordChange) => Promise<unknown>',
    )
    expect(
      files[`${ACCOUNT}/user-session-list/user-session-list.types.ts`],
    ).toContain('sessions: UserSessionsRead')
    expect(
      files[`${ACCOUNT}/user-account-menu/user-account-menu.types.ts`],
    ).toContain('onEndSession: () => Promise<unknown>')
    expect(
      files[
        `${ACCOUNT}/user-permissions-provider/user-permissions-provider.types.ts`
      ],
    ).toMatch(
      /export type UserPermissionsProviderProps = Pick<\s*ProtectedProviderProps,\s*'children' \| 'loading'\s*> & \{\s*permissions: UserProfile\['permissions'\]/u,
    )
  })

  it('ships the piece of each contact, by how the project proves it', () => {
    const paths = Object.keys(
      generateWebUiSourceFiles({
        baseLocale: 'en',
        features: featuresOf({
          contact: 'both',
          email_code: 'later',
          phone_code: 'before',
        }),
        locales: [
          'en',
        ],
        scope: '@acme',
      }),
    )

    expect(paths).toContain(
      `${ACCOUNT}/user-contact-verification/user-contact-verification.tsx`,
    )
    expect(paths).toContain(
      `${ACCOUNT}/user-phone-setting/user-phone-setting.tsx`,
    )
    expect(
      paths.filter((path) => path.includes('user-contact-setting')),
    ).toEqual([])
    expect(
      Object.keys(files).filter((path) =>
        /user-(?:contact-verification|phone-setting)/u.test(path),
      ),
    ).toEqual([])
  })

  /** Item 15: no component declares its props in the `.tsx`. */
  it('declares every props type in a types file', () => {
    for (const [path, source] of Object.entries(files)) {
      const isComponent = isComponentSource(path)

      if (isComponent) {
        expect(source, path).not.toMatch(/^(?:export )?type \w+Props\b/mu)
        expect(source, path).not.toMatch(/\}: \{ \w+: /u)
      }
    }
  })

  /** Item 12: every field shows an example of its format. */
  it('gives every field a placeholder, and the code a hint', () => {
    for (const [path, source] of Object.entries(files)) {
      const isComponent = isComponentSource(path)

      if (!isComponent) {
        continue
      }

      const fields = source.match(
        /<(?:EditableText|Input|PasswordInput|OTPInput|PhoneInput|PhoneNumberInput|Select)\b/gu,
      )
      const placeholders = source.match(/\n\s+placeholder=\{/gu)

      expect(placeholders?.length ?? 0, path).toBe(fields?.length ?? 0)
    }

    expect(
      files[
        'src/ui/application-code-verification/application-code-verification.tsx'
      ],
    ).toContain("t('tip')")
    expect(
      files[`${ACCOUNT}/user-time-zone-setting/user-time-zone-setting.tsx`],
    ).toContain("tooltip={t('zone.tooltip')}")
  })

  /** The package has no SDK, so the fields' rules are @turystack/fields'. */
  it('validates with the field schemas the contract is built from, never rules of its own', () => {
    expect(
      files[`${ACCOUNT}/user-name-setting/user-name-setting.tsx`],
    ).toContain('PersonNameSchema()')
    expect(
      files[`${ACCOUNT}/user-password-setting/user-password-setting.tsx`],
    ).toContain('PasswordSchema()')
    expect(
      files[
        'src/ui/application-code-verification/application-code-verification.tsx'
      ],
    ).toContain('OtpCodeSchema()')

    for (const [path, source] of Object.entries(files)) {
      const isTest = path.includes('.test.')

      if (!isTest) {
        expect(source, path).not.toMatch(/\bz\s*\.\s*object\(/u)
      }
    }
  })

  it('opens the person’s settings in a modal: a rail of the sections, the open one named in the header', () => {
    const settings =
      files[`${ACCOUNT}/user-account-settings/user-account-settings.tsx`] ?? ''

    expect(settings).toContain("<Modal.Rail title={t('title')}>")
    expect(settings).toContain("current={selected ? 'page' : undefined}")
    expect(settings).toContain('<Modal.Body>{current.content}</Modal.Body>')
    expect(settings).toContain('<Modal.Rail.Group label={management.label}>')
    expect(
      files[`${ACCOUNT}/user-account-menu/user-account-menu.tsx`],
    ).toContain('<AccountMenu')
    expect(
      Object.keys(files).filter((path) =>
        path.includes('user-profile-page-header'),
      ),
    ).toEqual([])
  })

  it('fills the scope and the base locale in', () => {
    for (const [path, source] of Object.entries(files)) {
      expect(source, path).not.toMatch(/__[A-Z_]+__/u)
    }
  })
})

describe('the languages of the repository', () => {
  it('names each language and types the profile locale by the ones shipped', () => {
    const locales =
      generate()[
        'src/support/application-locales/application-locales.constants.ts'
      ] ?? ''

    expect(locales).toContain(
      "export const applicationLocales = [\n  'pt-br',\n  'en',\n] as const",
    )
    expect(locales).toContain(
      "export const applicationBaseLocale: ApplicationLocale = 'pt-br'",
    )
    expect(locales).toContain("'pt-br': 'Português (Brasil)'")
  })

  it('leaves the switch and the profile locale out where there is one language', () => {
    const files = generate([
      'en',
    ])

    expect(
      Object.keys(files).filter((path) => {
        const isLocaleSwitcher = path.includes('/application-locale-switcher/')

        if (isLocaleSwitcher) {
          return true
        }

        const isAccountWithLanguage = path.includes(
          '/user-account-with-language/',
        )

        if (isAccountWithLanguage) {
          return true
        }

        return path.includes('/use-user-profile-locale/')
      }),
    ).toEqual([])
    expect(files['src/index.ts']).not.toContain('user-account-with-language')
    expect(files['src/features/account/index.ts']).toContain(
      "export * from '@/features/account/components/user-account/index.js'",
    )
    expect(files['src/features/application/index.ts']).not.toContain(
      'application-locale-switcher',
    )
    expect(files['src/features/account/index.ts']).not.toContain(
      'use-user-profile-locale',
    )
    expect(files['src/index.ts']).toContain('application-locales')
  })
})

describe('the messages the package specs read', () => {
  it('are the words the apps ship, with the libraries’ own', () => {
    const messages = generate()['src/support/test/messages.ts'] ?? ''

    expect(messages).toContain("...libraryErrorMessages['pt-br'],")
    expect(messages).toContain("label: 'Fuso horário',")
    expect(messages).toContain("tryAgain: 'Tentar novamente',")
    expect(messages).toContain(
      'export const testCatalog: LocaleCatalog<ApplicationLocale, TestMessages>',
    )
  })
})
