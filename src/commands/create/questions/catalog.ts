import { SUPPORTED_LOCALES } from '../../../workspace/locales.js'
import type {
  AnswersView,
  AppDetail,
  AppPeople,
  Question,
  QuestionId,
  ReasonId,
} from './types.js'

export const TYPED = 'type'

export const NO_DOMAIN = ''

export function detailedApps(view: AnswersView): string[] {
  const customer = view.get('apps').includes('customer')

  return [
    ...(customer
      ? [
          'customer',
        ]
      : []),
    ...view.get('other_apps'),
  ]
}

export function suggestedDetail(view: AnswersView, app: string): AppDetail {
  const forCustomers = [
    'checkout',
    'customer',
  ].includes(app)
  const withoutCompany = view.get('tenancy') === 'users'

  return {
    // A checkout sells to a person who has no account yet.
    access: app === 'checkout' ? 'public' : 'private',
    people: forCustomers || withoutCompany ? 'customer' : 'team',
    platform: app === 'management' ? 'native' : 'web',
  }
}

/** Who may use an app: the customer's own is for customers, and a team is a company's. */
export function peopleOf(view: AnswersView, app: string): AppPeople[] {
  if (app === 'customer') {
    return [
      'customer',
    ]
  }

  return view.get('tenancy') === 'users'
    ? [
        'customer',
        'platform',
      ]
    : [
        'team',
        'customer',
        'platform',
      ]
}

/** The end user's app is only its folder for now: its answers are recorded, and no screen is written. */
export function isFolderOnly(app: string): boolean {
  return app === 'customer'
}

/** The apps beside the project's own that `create` writes. */
export function writtenApps(view: AnswersView): string[] {
  return detailedApps(view).filter((app) => !isFolderOnly(app))
}

/** Whether a native app is written, not only answered. */
export function writesNativeApp(view: AnswersView): boolean {
  const details = view.get('app_details')

  return writtenApps(view).some((app) => details[app]?.platform !== 'web')
}

export function hasNativeApp(view: AnswersView): boolean {
  const details = view.get('app_details')

  return detailedApps(view).some((app) => details[app]?.platform !== 'web')
}

/** Whether the API signs the end user in: without a company it does for their app too, a folder or not. */
export function signsInCustomers(view: AnswersView): boolean {
  const details = view.get('app_details')
  const apps =
    view.get('tenancy') === 'users' ? detailedApps(view) : writtenApps(view)

  return apps.some((app) => details[app]?.people === 'customer')
}

function hasCustomerApp(view: AnswersView): boolean {
  const details = view.get('app_details')

  return detailedApps(view).some((app) => details[app]?.people === 'customer')
}

export function emailUse(view: AnswersView): 'none' | 'optional' | 'required' {
  const contact = view.get('contact')

  return contact === 'phone' ? view.get('other_contact') : 'required'
}

export function phoneUse(view: AnswersView): 'none' | 'optional' | 'required' {
  const contact = view.get('contact')

  return contact === 'email' ? view.get('other_contact') : 'required'
}

export function provesEmail(view: AnswersView): boolean {
  return emailUse(view) !== 'none' && view.get('email_code') !== 'none'
}

export function provesPhone(view: AnswersView): boolean {
  return phoneUse(view) !== 'none' && view.get('phone_code') === 'before'
}

/** Whether a contact every account has is confirmed by a code. */
export function provesRequiredContact(view: AnswersView): boolean {
  return (
    (emailUse(view) === 'required' && provesEmail(view)) ||
    (phoneUse(view) === 'required' && provesPhone(view))
  )
}

/** Whether the address of an account is confirmed: a code signs in by it, or it is the one contact left to prove. */
export function emailIsProved(view: AnswersView): boolean {
  return (
    provesEmail(view) ||
    (emailUse(view) !== 'none' && view.get('sign_in').includes('email_code')) ||
    (emailUse(view) === 'required' && !provesRequiredContact(view))
  )
}

/** The same, of the number. */
export function phoneIsProved(view: AnswersView): boolean {
  return (
    provesPhone(view) ||
    (emailUse(view) !== 'required' && !provesRequiredContact(view))
  )
}

const SOCIAL_PROVIDERS = [
  'apple',
  'facebook',
  'google',
  'microsoft',
]

/**
 * Whether a person opens an account by filling a form: with a password, or
 * with a code sent to a contact every account has. Otherwise a provider opens it.
 */
export function signsUpByForm(view: AnswersView): boolean {
  const signIn = view.get('sign_in')

  return (
    signIn.includes('password') ||
    (signIn.includes('email_code') && emailUse(view) === 'required') ||
    (signIn.includes('phone_code') && phoneUse(view) === 'required')
  )
}

export function signsInByProvider(view: AnswersView): boolean {
  return view.get('sign_in').some((way) => SOCIAL_PROVIDERS.includes(way))
}

export function manyLocales(view: AnswersView): boolean {
  return view.get('locales').length > 1
}

function invites(view: AnswersView, channel: string): boolean {
  return view.get('invite_channels').includes(channel)
}

function titleOf(name: string): string {
  return name
    .split('-')
    .filter(Boolean)
    .map((word) => `${word.charAt(0).toUpperCase()}${word.slice(1)}`)
    .join(' ')
}

function contactMissing(
  view: AnswersView,
  option: string,
): ReasonId | undefined {
  if (option === 'email' && emailUse(view) === 'none') {
    return 'account_without_email'
  }

  if (option === 'whatsapp' && phoneUse(view) === 'none') {
    return 'account_without_phone'
  }

  return undefined
}

/**
 * Every question of `create`, in the order it is asked. The words live in
 * `copy/`, one file per language; here is only what is asked, when, and what
 * the answer is when the person just presses Enter.
 */
export const QUESTIONS: readonly Question[] = [
  {
    fallback: () => 'pt-br',
    group: 'conversation',
    id: 'conversation_locale',
    kind: 'one',
    options: SUPPORTED_LOCALES,
  },
  {
    fallback: () => 'acme',
    group: 'project',
    id: 'name',
    kind: 'text',
  },
  {
    fallback: (view) => titleOf(view.get('name')),
    group: 'project',
    id: 'product',
    kind: 'text',
  },
  {
    fallback: (view) => [
      view.get('conversation_locale'),
    ],
    group: 'project',
    id: 'locales',
    kind: 'many',
    options: SUPPORTED_LOCALES,
  },
  {
    applies: manyLocales,
    fallback: (view) => {
      const locales = view.get('locales')
      const spoken = view.get('conversation_locale')

      return locales.includes(spoken) ? spoken : locales[0]
    },
    group: 'project',
    id: 'base_locale',
    kind: 'one',
    options: SUPPORTED_LOCALES,
  },
  {
    fallback: () => 'BR',
    group: 'project',
    id: 'country',
    kind: 'one',
    options: [
      'BR',
      'US',
      'PT',
    ],
    typed: true,
  },
  {
    fallback: () => '#14161B',
    group: 'project',
    id: 'color',
    kind: 'one',
    options: [
      '#14161B',
      '#1D4ED8',
      '#047857',
      '#6D28D9',
      '#BE185D',
      '#C2410C',
    ],
    typed: true,
  },
  {
    fallback: () => 'organizations',
    group: 'people',
    id: 'tenancy',
    kind: 'one',
    options: [
      'organizations',
      'workspaces',
      'users',
    ],
  },
  {
    blocked: (view, option) =>
      option === 'console' && view.get('tenancy') === 'users'
        ? 'no_company'
        : undefined,
    fallback: (view) =>
      view.get('tenancy') === 'users'
        ? [
            'customer',
            'backoffice',
          ]
        : [
            'console',
            'backoffice',
          ],
    group: 'people',
    id: 'apps',
    kind: 'many',
    options: [
      'console',
      'backoffice',
      'customer',
    ],
  },
  {
    blocked: (view, option) =>
      [
        'management',
        'partner',
      ].includes(option) && view.get('tenancy') === 'users'
        ? 'no_company'
        : undefined,
    fallback: () => [],
    group: 'people',
    id: 'other_apps',
    kind: 'many',
    options: [
      'checkout',
      'partner',
      'management',
    ],
    typed: true,
  },
  {
    applies: (view) => detailedApps(view).length > 0,
    fallback: (view) =>
      Object.fromEntries(
        detailedApps(view).map((app) => [
          app,
          suggestedDetail(view, app),
        ]),
      ),
    group: 'people',
    id: 'app_details',
    kind: 'apps',
  },
  {
    applies: (view) => view.get('tenancy') !== 'users',
    blocked: (view, option) =>
      option === 'invite' && !view.get('apps').includes('backoffice')
        ? 'needs_backoffice'
        : undefined,
    fallback: () => 'self',
    group: 'people',
    id: 'organization_entry',
    kind: 'one',
    options: [
      'self',
      'invite',
    ],
  },
  {
    applies: hasCustomerApp,
    fallback: () => 'self',
    group: 'people',
    id: 'customer_entry',
    kind: 'one',
    options: [
      'self',
      'team',
      'both',
    ],
  },
  {
    fallback: () => 'email',
    group: 'sign_in',
    id: 'contact',
    kind: 'one',
    options: [
      'email',
      'phone',
      'both',
    ],
  },
  {
    applies: (view) => view.get('contact') !== 'both',
    fallback: () => 'optional',
    group: 'sign_in',
    id: 'other_contact',
    kind: 'one',
    options: [
      'optional',
      'none',
    ],
  },
  {
    applies: (view) => emailUse(view) !== 'none',
    fallback: (view) => (view.get('contact') === 'phone' ? 'later' : 'before'),
    group: 'sign_in',
    id: 'email_code',
    kind: 'one',
    options: [
      'before',
      'later',
      'none',
    ],
  },
  {
    applies: (view) => phoneUse(view) !== 'none',
    fallback: (view) => (view.get('contact') === 'email' ? 'none' : 'before'),
    group: 'sign_in',
    id: 'phone_code',
    kind: 'one',
    options: [
      'before',
      'none',
    ],
  },
  {
    blocked: (view, option) => {
      if (option === 'email_code' && emailUse(view) === 'none') {
        return 'account_without_email'
      }

      if (option === 'phone_code' && !provesPhone(view)) {
        return 'needs_phone_code'
      }

      return undefined
    },
    fallback: () => [
      'password',
      'google',
    ],
    group: 'sign_in',
    id: 'sign_in',
    kind: 'many',
    options: [
      'password',
      'google',
      'email_code',
      'phone_code',
      'apple',
      'microsoft',
      'facebook',
    ],
  },
  {
    applies: (view) =>
      view.get('sign_in').includes('password') &&
      provesEmail(view) &&
      provesPhone(view),
    fallback: () => 'email',
    group: 'sign_in',
    id: 'recovery',
    kind: 'one',
    options: [
      'email',
      'phone',
      'both',
    ],
  },
  {
    // Every project has a team: the company's own, or the operators of the backoffice.
    // The invitation proves the contact it reaches, so the account must be able to hold it proved.
    blocked: (view, option) => {
      if (option === 'email' && emailUse(view) !== 'none') {
        return emailIsProved(view) ? undefined : 'needs_email_code'
      }

      if (option === 'whatsapp' && phoneUse(view) !== 'none') {
        return phoneIsProved(view) ? undefined : 'needs_phone_code'
      }

      return contactMissing(view, option)
    },
    fallback: (view) => [
      view.get('contact') === 'phone' || !emailIsProved(view)
        ? 'whatsapp'
        : 'email',
    ],
    group: 'invitation',
    id: 'invite_channels',
    kind: 'many',
    options: [
      'email',
      'whatsapp',
      'link',
    ],
  },
  {
    applies: (view) => invites(view, 'email') && invites(view, 'whatsapp'),
    fallback: () => 'both',
    group: 'invitation',
    id: 'invite_send',
    kind: 'one',
    options: [
      'both',
      'choose',
    ],
  },
  {
    applies: (view) => view.get('tenancy') === 'workspaces',
    fallback: () => 'organization',
    group: 'invitation',
    id: 'invite_scope',
    kind: 'one',
    options: [
      'organization',
      'workspaces',
    ],
  },
  {
    blocked: (view, option) =>
      option === 'push' && !hasNativeApp(view)
        ? 'needs_native_app'
        : contactMissing(view, option),
    fallback: (view) =>
      emailUse(view) === 'none'
        ? [
            'in_app',
          ]
        : [
            'email',
            'in_app',
          ],
    forced: (view, option) => {
      const signsInByEmail = view.get('sign_in').includes('email_code')

      if (option === 'email' && (provesEmail(view) || signsInByEmail)) {
        return 'sends_email_codes'
      }

      if (option === 'whatsapp' && provesPhone(view)) {
        return 'sends_phone_codes'
      }

      return option !== 'link' && invites(view, option)
        ? 'sends_invitation'
        : undefined
    },
    group: 'notices',
    id: 'channels',
    kind: 'many',
    options: [
      'email',
      'in_app',
      'whatsapp',
      'push',
      'realtime',
    ],
  },
  {
    applies: (view) => view.get('channels').includes('email'),
    fallback: () => 'ses',
    group: 'notices',
    id: 'email_provider',
    kind: 'one',
    options: [
      'ses',
      'smtp',
    ],
  },
  ...(
    [
      'idempotency_store',
      'cache_store',
      'lock_store',
    ] satisfies QuestionId[]
  ).map(
    (id): Question => ({
      fallback: () => 'dynamodb',
      group: 'storage',
      id,
      kind: 'one',
      options: [
        'dynamodb',
        'redis',
      ],
    }),
  ),
  {
    applies: manyLocales,
    fallback: () => 'no',
    group: 'content',
    id: 'content_translation',
    kind: 'one',
    options: [
      'no',
      'yes',
    ],
  },
  {
    applies: (view) =>
      manyLocales(view) && view.get('content_translation') === 'yes',
    fallback: () => 'anthropic',
    group: 'content',
    id: 'translation_provider',
    kind: 'one',
    options: [
      'anthropic',
      'openai',
      'gemini',
    ],
    required: true,
  },
  {
    applies: (view) =>
      manyLocales(view) && view.get('content_translation') === 'no',
    fallback: () => 'no',
    group: 'content',
    id: 'content_inputs',
    kind: 'one',
    options: [
      'no',
      'yes',
    ],
  },
  {
    fallback: () => 'yes',
    group: 'content',
    id: 'audit',
    kind: 'one',
    options: [
      'yes',
      'no',
    ],
  },
  {
    fallback: () => 'postgres',
    group: 'content',
    id: 'search_store',
    kind: 'one',
    options: [
      'postgres',
      'opensearch',
    ],
  },
  {
    fallback: () => 'host',
    group: 'hosting',
    id: 'hosting',
    kind: 'one',
    options: [
      'host',
      'managed',
      'serverless',
    ],
  },
  {
    fallback: () => [],
    group: 'hosting',
    id: 'stages',
    kind: 'many',
    options: [
      'dev',
      'stg',
    ],
    typed: true,
  },
  {
    fallback: () => 'us-east-1',
    group: 'hosting',
    id: 'region',
    kind: 'one',
    options: [
      'us-east-1',
      'sa-east-1',
    ],
  },
  {
    fallback: () => NO_DOMAIN,
    group: 'hosting',
    id: 'domain',
    kind: 'one',
    options: [
      NO_DOMAIN,
    ],
    typed: true,
  },
  {
    fallback: () => [
      'claude',
    ],
    group: 'tools',
    id: 'skills',
    kind: 'many',
    options: [
      'claude',
      'codex',
    ],
  },
  {
    fallback: () => 'yes',
    group: 'tools',
    id: 'install',
    kind: 'one',
    options: [
      'yes',
      'no',
    ],
  },
]

/** The lists that may stay empty: nothing extra is an answer. */
export const MAY_BE_EMPTY: readonly QuestionId[] = [
  'other_apps',
  'skills',
  'stages',
]
