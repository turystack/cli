import { describe, expect, it } from 'vitest'

import { DEFAULT_FEATURES, featuresOf } from '../questions/features.js'
import { generateSignInFiles } from './oauth-clients-sign-in.js'

const files = generateSignInFiles({
  baseLocale: 'en',
  features: DEFAULT_FEATURES,
  locales: [
    'en',
    'pt-br',
  ],
})

describe("the sign-in screen's words, owned by the oauth-clients package", () => {
  it('holds them by locale, every other locale typed against the base', () => {
    expect(files['src/i18n/en/sign-in/index.ts']).toContain(
      "  title: 'Sign in to {brand}',",
    )
    expect(files['src/i18n/en/sign-in/index.ts']).toMatch(/\} as const\n$/u)
    expect(files['src/i18n/pt-br/sign-in/index.ts']).toContain(
      "  title: 'Entrar em {brand}',",
    )
    expect(files['src/i18n/pt-br/sign-in/index.ts']).toContain(
      '} satisfies LocaleMessages<typeof en>',
    )
    expect(files['src/i18n/index.ts']).toContain(
      "import en from './en/sign-in/index.js'\nimport ptBr from './pt-br/sign-in/index.js'",
    )
    expect(files['src/i18n/index.ts']).toContain(
      "export const baseLocale = 'en'",
    )
    expect(files['src/i18n/index.ts']).toContain(
      'export const signInMessages = {\n  en,\n  ptBr,\n}',
    )
  })

  it("signs a person in on the screen with the base locale's words, and holds the prd edge", () => {
    expect(files['src/e2e/sign-in.ts']).toContain(
      'const signInWords = signInMessages.en',
    )
    expect(files['src/e2e/sign-in.ts']).toContain(
      '.getByLabel(signInWords.email.label, {',
    )
    // Only that the browser left the sign-in app: what the app shows next is
    // awaited by its effect, never by the page's load.
    expect(files['src/e2e/sign-in.ts']).toContain("waitUntil: 'commit',")
    // The heading names the product as the screen does: the brand fills it.
    expect(files['src/e2e/sign-in.ts']).toContain(
      "name: signInWords.title.replace('{brand}', brandName),",
    )
    expect(files['src/e2e/index.ts']).toBe(
      "export { signIn, signInHeading, signInRefused } from '@/e2e/sign-in.js'\n",
    )
  })

  it('signs a test person in by the phone where the phone is what they sign in with', () => {
    const byPhone = generateSignInFiles({
      baseLocale: 'en',
      features: featuresOf({
        contact: 'phone',
        other_contact: 'none',
      }),
      locales: [
        'en',
      ],
    })

    expect(byPhone['src/e2e/sign-in.ts']).toContain(
      '.getByLabel(signInWords.identifier.phone.label, {',
    )
    expect(byPhone['src/e2e/sign-in.ts']).toContain(
      '.fill(String(tenant.phone))',
    )
  })
})
