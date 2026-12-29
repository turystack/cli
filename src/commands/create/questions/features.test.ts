import { describe, expect, it } from 'vitest'

import {
  FEATURES,
  type Feature,
  featuresOf,
  translationProviderOf,
} from './features.js'

describe('featuresOf', () => {
  it('reads the default project', () => {
    expect(
      [
        ...featuresOf({}),
      ].sort(),
    ).toEqual(
      [
        'account_code',
        'account_form',
        'app_backoffice',
        'app_console',
        'audit',
        'code_request',
        'contact_code',
        'company',
        'email',
        'email_proof',
        'email_proof_first',
        'email_required',
        'identify_email',
        'invite_email',
        'invite_to_email',
        'notice',
        'notice_email',
        'notice_in_app',
        'notice_preference',
        'open_sign_up',
        'phone',
        'recovery_email',
        'sign_in_google',
        'sign_in_password',
        'sign_in_redirect',
        'sign_in_social',
        'sign_up_code',
        'sign_up_email_code',
        'sign_up_form',
      ].sort(),
    )
  })

  it('reads a project of people: no company, and a customer who signs up', () => {
    const features = featuresOf({
      tenancy: 'users',
    })

    expect(features.has('company')).toBe(false)
    expect(features.has('workspaces')).toBe(false)
    expect(features.has('customer_sign_up')).toBe(true)
  })

  it('keeps texts per language only with more than one, by AI or typed by hand', () => {
    const locales = [
      'pt-br' as const,
      'en' as const,
    ]
    const translated = featuresOf({
      content_translation: 'yes',
      locales,
      translation_provider: 'gemini',
    })
    const typed = featuresOf({
      content_inputs: 'yes',
      locales,
    })
    const oneLanguage = featuresOf({
      content_translation: 'yes',
    })

    expect(translated.has('content_translation')).toBe(true)
    expect(translated.has('localized_content')).toBe(true)
    expect(translationProviderOf(translated)).toBe('gemini')
    expect(typed.has('content_inputs')).toBe(true)
    expect(typed.has('localized_content')).toBe(true)
    expect(translationProviderOf(typed)).toBeUndefined()
    expect(oneLanguage.has('localized_content')).toBe(false)
    expect(translationProviderOf(oneLanguage)).toBeUndefined()
  })

  it('recovers the password by the only contact that is proved', () => {
    const features = featuresOf({
      contact: 'phone',
      other_contact: 'none',
    })

    expect(features.has('recovery_phone')).toBe(true)
    expect(features.has('recovery_email')).toBe(false)
  })

  it('proves a contact every account has, whatever the codes said', () => {
    const features = featuresOf({
      email_code: 'none',
    })

    expect(features.has('email_proof')).toBe(true)
    expect(features.has('email_verification')).toBe(true)
    expect(features.has('sign_up_code')).toBe(false)
  })

  it('asks the code at the sign-up, or leaves the e-mail to the profile', () => {
    const before = featuresOf({
      contact: 'both',
      email_code: 'later',
      phone_code: 'before',
    })

    expect(before.has('sign_up_phone_code')).toBe(true)
    expect(before.has('sign_up_email_code')).toBe(false)
    expect(before.has('email_verification')).toBe(true)
  })

  it.each([
    {
      isServed: false,
      tenancy: 'organizations',
    },
    {
      isServed: true,
      tenancy: 'users',
    },
  ] as const)(
    'turns on what the end user’s app brings only where the API serves them: $tenancy',
    ({ isServed, tenancy }) => {
      const features = featuresOf({
        app_details: {
          customer: {
            access: 'private',
            people: 'customer',
            platform: 'both',
          },
        },
        apps:
          tenancy === 'users'
            ? [
                'backoffice',
                'customer',
              ]
            : [
                'console',
                'backoffice',
                'customer',
              ],
        tenancy,
      })

      for (const feature of [
        'customer_sign_up',
        'native_app',
      ] as const) {
        expect(features.has(feature)).toBe(isServed)
      }
    },
  )

  it.each([
    [
      'password',
      {
        account_form: true,
        sign_in_code: false,
        sign_in_password: true,
        sign_in_social: false,
        sign_up_form: true,
      },
    ],
    [
      'google',
      {
        account_form: false,
        sign_in_code: false,
        sign_in_password: false,
        sign_in_social: true,
        sign_up_form: false,
      },
    ],
    [
      'email_code',
      {
        account_form: true,
        sign_in_code: true,
        sign_in_password: false,
        sign_in_social: false,
        sign_up_form: true,
      },
    ],
  ] as const)('turns on what signing in by %s alone needs', (way, expected) => {
    const features = featuresOf({
      sign_in: [
        way,
      ],
    })

    for (const [feature, isOn] of Object.entries(expected)) {
      expect(features.has(feature as Feature), feature).toBe(isOn)
    }
    // Only a password is recovered.
    expect(features.has('recovery_email')).toBe(way === 'password')
  })

  it.each([
    [
      [
        'email',
      ],
      {
        contact_code: true,
        invite_proof: false,
        invite_to_email: true,
        invite_to_phone: false,
      },
    ],
    [
      [
        'link',
      ],
      {
        invite_proof: true,
        invite_to_email: true,
        invite_to_phone: false,
      },
    ],
    [
      [
        'whatsapp',
      ],
      {
        invitation_email_code: true,
        invite_proof: false,
        invite_to_email: false,
        invite_to_phone: true,
      },
    ],
    [
      [
        'whatsapp',
        'link',
      ],
      {
        invitation_identifier: true,
        invite_proof: true,
        invite_to_email: false,
        invite_to_phone: true,
      },
    ],
  ])(
    'asks who invites for the contact %j needs',
    (invite_channels, expected) => {
      const features = featuresOf({
        invite_channels,
        phone_code: 'before',
      })

      for (const [feature, isOn] of Object.entries(expected)) {
        expect(features.has(feature as Feature), feature).toBe(isOn)
      }
    },
  )

  it('closes the sign-up when only the operators create a company', () => {
    const features = featuresOf({
      organization_entry: 'invite',
    })

    expect(features.has('company_invite_only')).toBe(true)
    expect(features.has('open_sign_up')).toBe(false)
    expect(features.has('sign_up_form')).toBe(false)
    expect(features.has('sign_up_code')).toBe(false)
  })

  it('closes the sign-up when only the team registers the customer, and proves the contact it typed', () => {
    const features = featuresOf({
      customer_entry: 'team',
      tenancy: 'users',
    })

    expect(features.has('open_sign_up')).toBe(false)
    expect(features.has('customer_by_team')).toBe(true)
    expect(features.has('contact_claim')).toBe(true)
    expect(features.has('customer_notice_email')).toBe(true)
    expect(features.has('customer_notice_whatsapp')).toBe(false)
  })

  it('tells the customer by WhatsApp only when the account has no e-mail', () => {
    const features = featuresOf({
      contact: 'phone',
      customer_entry: 'both',
      other_contact: 'none',
      tenancy: 'users',
    })

    expect(features.has('open_sign_up')).toBe(true)
    expect(features.has('customer_notice_email')).toBe(false)
    expect(features.has('customer_notice_whatsapp')).toBe(true)
  })

  it.each([
    {
      tenancy: 'users' as const,
    },
    {
      customer_entry: 'team' as const,
    },
  ])('leaves the customer to sign up alone: %j', (answers) => {
    const features = featuresOf(answers)

    expect(features.has('customer_by_team')).toBe(false)
    expect(features.has('contact_claim')).toBe(false)
    expect(features.has('customer_notice_email')).toBe(false)
    expect(features.has('customer_notice_whatsapp')).toBe(false)
  })

  it('names each feature once', () => {
    expect(new Set(FEATURES).size).toBe(FEATURES.length)
  })
})
