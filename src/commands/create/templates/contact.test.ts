import { describe, expect, it } from 'vitest'

import { databaseSchemaOf } from '../../../workspace/database-schema.js'
import type { GeneratedFiles } from '../../../workspace/fs.js'
import { featuresOf } from '../questions/features.js'
import type { Answers } from '../questions/types.js'
import { generateDatabaseFiles } from './database.js'
import { generateIamFiles } from './iam.js'
import { generateWebFiles } from './web.js'
import { generateWebUiSourceFiles } from './web-ui-sources.js'

/** What the answers about the contacts of a person write, front to back. */
function generate(given: Partial<Answers>) {
  const features = featuresOf(given)

  return {
    auth: generateWebFiles({
      apiBaseUrl: 'http://localhost:3000',
      audience: 'auth',
      baseLocale: 'en',
      dependencies: {},
      devDependencies: {},
      domains: [],
      features,
      kind: 'auth',
      locales: [
        'en',
      ],
      name: 'auth',
      project: 'acme',
      scope: '@acme',
    }),
    database: generateDatabaseFiles({
      baseLocale: 'en',
      databaseName: 'acme',
      dependencies: {},
      devDependencies: {},
      features,
      project: 'acme',
      scope: '@acme',
    }),
    iam: generateIamFiles({
      dependencies: {},
      devDependencies: {},
      features,
      scope: '@acme',
    }),
    ui: generateWebUiSourceFiles({
      baseLocale: 'en',
      features,
      locales: [
        'en',
      ],
      scope: '@acme',
    }),
  }
}

/** The user table's contact columns, as the schema names them. */
function contactColumns(files: GeneratedFiles): string[] {
  const schema = databaseSchemaOf(files)
  const table = /\n {2}iam_user: [\s\S]*?\n {2}\),\n/u.exec(schema)?.[0] ?? ''

  return [
    ...table.matchAll(/^ {6}((?:email|phone)\w*): schema/gmu),
  ].map((match) => match[1] ?? '')
}

const SIGN_UP = 'src/features/sign-up/components'
const ACCOUNT = 'src/features/account/components'

describe('the contact of a person', () => {
  it('keeps no address in a project of phones, and signs in by the number', () => {
    const { auth, database, iam, ui } = generate({
      contact: 'phone',
      other_contact: 'none',
    })
    const user = iam['src/entities/user/user.schema.ts'] ?? ''

    expect(contactColumns(database)).toEqual([
      'phone',
      'phone_verified_at',
    ])
    expect(user).toContain('phone:')
    expect(user).not.toMatch(/\bemail\b/u)
    expect(
      iam['src/use-cases/user/change-user-phone/change-user-phone.use-case.ts'],
    ).toBeDefined()
    expect(
      iam['src/use-cases/user/change-user-email/change-user-email.use-case.ts'],
    ).toBeUndefined()
    expect(
      ui[`${ACCOUNT}/user-phone-setting/user-phone-setting.tsx`],
    ).toBeDefined()
    expect(
      auth['src/ui/phone-number-input/phone-number-input.tsx'],
    ).toBeUndefined()
    expect(auth[`${SIGN_UP}/user-sign-up-form/user-sign-up-form.tsx`]).toMatch(
      /name="phone"/u,
    )
  })

  it('keeps no number where only the address is asked for', () => {
    const { database, iam, ui } = generate({
      contact: 'email',
      other_contact: 'none',
    })

    expect(contactColumns(database)).toEqual([
      'email',
      'email_verified_at',
    ])
    expect(iam['src/entities/user/user.schema.ts']).not.toMatch(/\bphone\b/u)
    expect(
      Object.keys(ui).filter((path) =>
        /phone-setting|contact-setting|phone-number/u.test(path),
      ),
    ).toEqual([])
  })

  it('asks for the other contact in the account, never at the sign-up, when it is optional', () => {
    const { auth, database, ui } = generate({
      other_contact: 'optional',
    })

    expect(contactColumns(database)).toEqual([
      'email',
      'phone',
      'email_verified_at',
      'phone_verified_at',
    ])
    expect(
      ui[`${ACCOUNT}/user-contact-setting/user-contact-setting.tsx`],
    ).toBeDefined()
    expect(
      auth[`${SIGN_UP}/user-sign-up-form/user-sign-up-form.tsx`],
    ).not.toMatch(/name="phone"/u)
  })

  it('asks the code of the e-mail at the sign-up, or leaves the address to be proved in the account', () => {
    const step = `${SIGN_UP}/user-sign-up-code-form/user-sign-up-code-form.tsx`
    const proof = `${ACCOUNT}/user-contact-verification/user-contact-verification.tsx`
    const before = generate({
      email_code: 'before',
    })
    const later = generate({
      email_code: 'later',
    })

    expect(before.auth[step]).toContain('name="email_code"')
    expect(before.ui[proof]).toBeUndefined()
    expect(later.auth[step]).toBeUndefined()
    expect(later.ui[proof]).toBeDefined()
  })

  it.each([
    [
      'email',
      [
        'email',
      ],
    ],
    [
      'phone',
      [
        'whatsapp',
      ],
    ],
    [
      'both',
      [
        'email',
        'whatsapp',
      ],
    ],
  ] as const)('recovers the password by %s', (recovery, channels) => {
    const { iam } = generate({
      contact: 'both',
      phone_code: 'before',
      recovery,
    })
    const constants = iam['src/entities/otp/otp.constants.ts'] ?? ''
    const declared = /password_reset: \[([^\]]*)\]/u.exec(constants)?.[1] ?? ''

    expect(
      [
        ...declared.matchAll(/'(\w+)'/gu),
      ].map((match) => match[1]),
    ).toEqual(channels)
  })
})
