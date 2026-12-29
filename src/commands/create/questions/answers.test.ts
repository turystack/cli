import { describe, expect, it } from 'vitest'

import {
  accountsOf,
  assertAnswersFit,
  completeAnswers,
  invalidStages,
  parseAnswers,
  problemsOf,
  viewOf,
  warningsOf,
} from './answers.js'
import { MAY_BE_EMPTY, QUESTIONS } from './catalog.js'
import type { Answers } from './types.js'

const KITE: Partial<Answers> = {
  app_details: {
    customer: {
      access: 'private',
      people: 'customer',
      platform: 'native',
    },
  },
  apps: [
    'console',
    'backoffice',
    'customer',
  ],
  contact: 'phone',
  content_translation: 'yes',
  invite_channels: [
    'whatsapp',
    'link',
  ],
  locales: [
    'pt-br',
    'en',
  ],
  name: 'northwind',
  other_apps: [
    'management',
  ],
  sign_in: [
    'password',
    'phone_code',
    'google',
  ],
  tenancy: 'workspaces',
}

describe('the default answers', () => {
  it('make a repository with nothing but Enter', () => {
    const answers = completeAnswers({})

    expect(problemsOf({})).toEqual([])
    expect(answers).toMatchObject({
      apps: [
        'console',
        'backoffice',
      ],
      audit: 'yes',
      contact: 'email',
      email_code: 'before',
      hosting: 'host',
      idempotency_store: 'dynamodb',
      locales: [
        'pt-br',
      ],
      name: 'acme',
      product: 'Acme',
      stages: [
        'prd',
      ],
      tenancy: 'organizations',
    })
  })

  it('are always one of the options, or a value that may be typed', () => {
    const view = viewOf({})

    for (const question of QUESTIONS.filter(({ options }) => options)) {
      for (const value of [
        question.fallback(view),
      ].flat()) {
        expect(question.options, question.id).toContain(value)
      }
    }
  })

  it('leave no list empty that cannot be', () => {
    const answers = completeAnswers({})

    for (const question of QUESTIONS.filter(({ kind }) => kind === 'many')) {
      const answered = answers[question.id] as string[] | undefined
      const mayBeEmpty = MAY_BE_EMPTY.includes(question.id)

      expect(mayBeEmpty || answered?.length, question.id).toBeTruthy()
    }
  })
})

describe('a default that follows another answer', () => {
  it('takes the language of the conversation as the first locale', () => {
    expect(
      viewOf({
        conversation_locale: 'de',
      }).get('locales'),
    ).toEqual([
      'de',
    ])
  })

  it('proves the phone, and invites by WhatsApp, when the phone is the contact', () => {
    const view = viewOf({
      contact: 'phone',
    })

    expect(view.get('phone_code')).toBe('before')
    expect(view.get('email_code')).toBe('later')
    expect(view.get('invite_channels')).toEqual([
      'whatsapp',
    ])
  })

  it('invites only by a contact the account holds proved', () => {
    expect(
      viewOf({
        contact: 'both',
        email_code: 'none',
        invite_channels: [
          'email',
          'whatsapp',
        ],
        phone_code: 'before',
        sign_in: [
          'google',
        ],
      }).get('invite_channels'),
    ).toEqual([
      'whatsapp',
    ])
    expect(
      viewOf({
        invite_channels: [
          'email',
          'whatsapp',
        ],
        phone_code: 'none',
      }).get('invite_channels'),
    ).toEqual([
      'email',
    ])
  })

  it('refuses a company by invitation with no backoffice to create it', () => {
    expect(() =>
      assertAnswersFit({
        apps: [
          'console',
        ],
        organization_entry: 'invite',
      }),
    ).toThrow('organization_entry: invite does not fit the other answers.')
  })

  it('names the product after the repository', () => {
    expect(
      viewOf({
        name: 'blue-harbor',
      }).get('product'),
    ).toBe('Blue Harbor')
  })
})

describe('a project whose data belong to the person', () => {
  const answers = completeAnswers({
    tenancy: 'users',
  })

  it('is born with the customer app and the backoffice, and no console', () => {
    expect(answers.apps).toEqual([
      'backoffice',
      'customer',
    ])
    expect(answers.app_details?.customer).toEqual({
      access: 'private',
      people: 'customer',
      platform: 'web',
    })
  })

  it('asks nothing about a company', () => {
    expect(answers).not.toHaveProperty('organization_entry')
    expect(answers).not.toHaveProperty('invite_scope')
  })

  it('keeps the invitation for the operators, whom every project has', () => {
    expect(answers.invite_channels).toEqual([
      'email',
    ])
    expect(
      completeAnswers({
        apps: [
          'customer',
        ],
        tenancy: 'users',
      }),
    ).toHaveProperty('invite_channels')
  })

  it('refuses a file that asks for the console', () => {
    expect(() =>
      assertAnswersFit({
        apps: [
          'console',
        ],
        tenancy: 'users',
      }),
    ).toThrow('apps: console does not fit the other answers.')
  })
})

describe('what the answers force or block', () => {
  it('turns on the channel that sends a code', () => {
    expect(
      viewOf({
        channels: [
          'in_app',
        ],
        contact: 'phone',
      }).get('channels'),
    ).toEqual(
      expect.arrayContaining([
        'in_app',
        'whatsapp',
      ]),
    )
  })

  it('drops the sign-in by WhatsApp without a proved phone', () => {
    expect(
      viewOf({
        sign_in: [
          'password',
          'phone_code',
        ],
      }).get('sign_in'),
    ).toEqual([
      'password',
    ])
  })

  it('takes a stage of exactly three lowercase letters', () => {
    expect(
      invalidStages([
        'dev',
        'hml',
        'prd',
        'sbx',
        'stg',
        'tst',
      ]),
    ).toEqual([])
    expect(
      invalidStages([
        'DEV',
        'demo',
        'e2e',
        'qa',
        'staging',
        't-s',
      ]),
    ).toEqual([
      'DEV',
      'demo',
      'e2e',
      'qa',
      'staging',
      't-s',
    ])
  })

  it('orders the stages, and production is always the last', () => {
    expect(
      viewOf({
        stages: [
          'stg',
          'tst',
          'dev',
        ],
      }).get('stages'),
    ).toEqual([
      'dev',
      'tst',
      'stg',
      'prd',
    ])
  })
})

describe('the AI of the translation', () => {
  const translated: Partial<Answers> = {
    content_translation: 'yes',
    locales: [
      'pt-br',
      'en',
    ],
  }

  it('is asked for by name when the answers come from a file', () => {
    expect(() => assertAnswersFit(translated)).toThrow(
      'translation_provider is missing',
    )
    expect(() =>
      assertAnswersFit({
        ...translated,
        translation_provider: 'openai',
      }),
    ).not.toThrow()
  })

  it('is not asked for without the translation', () => {
    expect(() =>
      assertAnswersFit({
        ...translated,
        content_translation: 'no',
      }),
    ).not.toThrow()
  })
})

describe('problemsOf', () => {
  it.each<
    [
      string,
      Partial<Answers>,
    ]
  >([
    [
      'name',
      {
        name: 'Acme',
      },
    ],
    [
      'color',
      {
        color: 'green',
      },
    ],
    [
      'country',
      {
        country: 'arg',
      },
    ],
    [
      'domain',
      {
        domain: 'https://acme.com',
      },
    ],
    [
      'app_name',
      {
        other_apps: [
          'api',
        ],
      },
    ],
    [
      'stage_name',
      {
        stages: [
          'QA 1',
        ],
      },
    ],
    [
      'apps_empty',
      {
        apps: [],
      },
    ],
    [
      'invite_empty',
      {
        invite_channels: [],
      },
    ],
    [
      'sign_in_empty',
      {
        sign_in: [],
      },
    ],
    [
      'recovery_impossible',
      {
        email_code: 'none',
      },
    ],
  ])('names %s', (id, given) => {
    expect(problemsOf(given).map((problem) => problem.id)).toEqual([
      id,
    ])
  })
})

describe('what the person is told', () => {
  it('lists the accounts and the warnings of a project with every kind of account', () => {
    expect(problemsOf(KITE)).toEqual([])
    expect(accountsOf(KITE)).toEqual([
      'AWS',
      'GitHub',
      'Meta (WhatsApp)',
      'Google Cloud',
      'Apple Developer',
      'Google Play',
      'Anthropic',
    ])
    expect(warningsOf(KITE)).toEqual([
      'whatsapp_account',
      'ses_sandbox',
      'link_forwarded',
      'phone_after_social',
      'apple_with_social',
    ])
  })
})

describe('parseAnswers', () => {
  it('reads back what a repository keeps', () => {
    const kept = completeAnswers(KITE)
    const read = parseAnswers(JSON.stringify(kept))

    expect(() => assertAnswersFit(read)).not.toThrow()
    expect(completeAnswers(read)).toMatchObject(kept)
  })

  it.each([
    [
      '{"colour":"#000000"}',
      '"colour" is not a question of create.',
    ],
    [
      '{"hosting":"heroku"}',
      'hosting: "heroku" is not one of host, managed, serverless',
    ],
    [
      '{"locales":"pt-br"}',
      'locales takes a list.',
    ],
    [
      '{"app_details":{"customer":{"platform":"ios"}}}',
      'app_details: each app needs platform',
    ],
    [
      '[]',
      'The answers file is a JSON object',
    ],
  ])('refuses %s', (source, message) => {
    expect(() => parseAnswers(source)).toThrow(message)
  })

  it('refuses an answer to a question the others hide', () => {
    expect(() =>
      assertAnswersFit({
        recovery: 'phone',
      }),
    ).toThrow('recovery does not apply to the other answers.')
  })
})
