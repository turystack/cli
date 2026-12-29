import { describe, expect, it } from 'vitest'

import { notBuiltYet } from './built.js'
import type { Answers, QuestionId } from './types.js'

const APPS: QuestionId[] = [
  'app_details',
  'apps',
  'other_apps',
]

const CONTACTS: QuestionId[] = [
  'contact',
  'email_code',
  'other_contact',
  'phone_code',
  'recovery',
]

describe('notBuiltYet', () => {
  it.each([
    'organization',
    'workspaces',
  ] as const)(
    'builds the companies with workspaces, an invitation reaching the %s',
    (invite_scope) => {
      const pending = notBuiltYet({
        invite_scope,
        tenancy: 'workspaces',
      })

      expect(pending).not.toContain('tenancy')
      expect(pending).not.toContain('invite_scope')
    },
  )

  it.each([
    'organizations',
    'users',
    'workspaces',
  ] as const)('builds the other apps, sites and native, with %s', (tenancy) => {
    const pending = notBuiltYet({
      app_details: {
        management: {
          access: 'private',
          people: 'team',
          platform: 'native',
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
      other_apps: [
        'checkout',
        'management',
      ],
      tenancy,
    })

    expect(pending.filter((id) => APPS.includes(id))).toEqual([])
  })

  it('builds the people’s app and the backoffice where the data belongs to the person', () => {
    const pending = notBuiltYet({
      tenancy: 'users',
    })

    expect(
      pending.filter((id) =>
        [
          ...APPS,
          'tenancy',
        ].includes(id),
      ),
    ).toEqual([])
  })

  it.each([
    'both',
    'native',
    'web',
  ] as const)(
    'writes the folder of the people’s app, %s as it is',
    (platform) => {
      expect(
        notBuiltYet({
          app_details: {
            customer: {
              access: 'private',
              people: 'customer',
              platform,
            },
          },
          tenancy: 'users',
        }),
      ).not.toContain('app_details')
    },
  )

  it('says it does not write one app alone there', () => {
    expect(
      notBuiltYet({
        apps: [
          'customer',
        ],
        tenancy: 'users',
      }),
    ).toContain('apps')
  })

  it.each([
    'organizations',
    'workspaces',
  ] as const)('builds both ways a company enters, with %s', (tenancy) => {
    for (const organization_entry of [
      'invite',
      'self',
    ] as const) {
      expect(
        notBuiltYet({
          organization_entry,
          tenancy,
        }),
      ).not.toContain('organization_entry')
    }
  })

  it('follows the country, the idempotency store and the hosting, whatever they are', () => {
    const pending = notBuiltYet({
      country: 'US',
      hosting: 'serverless',
      idempotency_store: 'redis',
    })

    for (const id of [
      'country',
      'hosting',
      'idempotency_store',
    ] as const) {
      expect(pending).not.toContain(id)
    }
  })

  it.each([
    'organizations',
    'users',
    'workspaces',
  ] as const)(
    'builds every channel of an invitation and both ways of sending, with %s',
    (tenancy) => {
      const answers: Partial<Answers>[] = [
        {
          invite_channels: [
            'link',
          ],
        },
        {
          contact: 'phone',
          invite_channels: [
            'whatsapp',
          ],
        },
        ...(
          [
            'both',
            'choose',
          ] as const
        ).map((invite_send) => ({
          contact: 'both' as const,
          invite_channels: [
            'email' as const,
            'whatsapp' as const,
            'link' as const,
          ],
          invite_send,
          phone_code: 'before' as const,
        })),
      ]
      const pending = answers.flatMap((given) =>
        notBuiltYet({
          ...given,
          tenancy,
        }),
      )

      expect(pending).not.toContain('invite_channels')
      expect(pending).not.toContain('invite_send')
    },
  )

  it('says a repository without the console is not built', () => {
    expect(
      notBuiltYet({
        apps: [
          'backoffice',
        ],
      }),
    ).toContain('apps')
  })

  it.each([
    'organizations',
    'users',
    'workspaces',
  ] as const)('builds every contact, code and recovery, with %s', (tenancy) => {
    const answers: Partial<Answers>[] = [
      {},
      {
        email_code: 'later',
      },
      {
        contact: 'phone',
        other_contact: 'none',
      },
      {
        contact: 'phone',
        other_contact: 'optional',
      },
      {
        contact: 'both',
        phone_code: 'before',
        recovery: 'both',
      },
      {
        contact: 'both',
        email_code: 'none',
        phone_code: 'before',
      },
    ]

    expect(
      answers.flatMap((given) =>
        notBuiltYet({
          ...given,
          tenancy,
        }).filter((id) => CONTACTS.includes(id)),
      ),
    ).toEqual([])
  })

  it.each([
    'apple',
    'email_code',
    'facebook',
    'google',
    'microsoft',
    'password',
    'phone_code',
  ] as const)('builds signing in by %s alone', (way) => {
    expect(
      notBuiltYet({
        contact: way === 'phone_code' ? 'phone' : 'email',
        sign_in: [
          way,
        ],
      }),
    ).not.toContain('sign_in')
  })

  it.each([
    'organizations',
    'users',
    'workspaces',
  ] as const)('builds every channel but push, with %s', (tenancy) => {
    const channels: Answers['channels'][] = [
      [],
      [
        'email',
      ],
      [
        'in_app',
      ],
      [
        'realtime',
      ],
      [
        'whatsapp',
      ],
      [
        'email',
        'in_app',
        'realtime',
        'whatsapp',
      ],
    ]

    for (const chosen of channels) {
      expect(
        notBuiltYet({
          channels: chosen,
          tenancy,
        }),
      ).not.toContain('channels')
    }

    expect(
      notBuiltYet({
        app_details: {
          customer: {
            access: 'private',
            people: 'customer',
            platform: 'native',
          },
        },
        apps: [
          ...(tenancy === 'users'
            ? []
            : [
                'console' as const,
              ]),
          'backoffice',
          'customer',
        ],
        channels: [
          'in_app',
          'push',
        ],
        tenancy,
      }),
    ).toContain('channels')
  })

  it('says the codes no contact would be proved by', () => {
    expect(
      notBuiltYet({
        email_code: 'none',
      }),
    ).toContain('email_code')
    expect(
      notBuiltYet({
        contact: 'phone',
        other_contact: 'none',
        phone_code: 'none',
      }),
    ).toContain('phone_code')
  })

  it.each([
    'both',
    'self',
    'team',
  ] as const)(
    'records how the end user of the folder-only app gets an account: %s',
    (customer_entry) => {
      const answers: Partial<Answers> = {
        apps: [
          'console',
          'backoffice',
          'customer',
        ],
        customer_entry,
      }

      expect(notBuiltYet(answers)).not.toContain('customer_entry')
      // An app the end user signs in to is written: only the sign-up is built.
      expect(
        notBuiltYet({
          ...answers,
          other_apps: [
            'checkout',
          ],
        }).includes('customer_entry'),
      ).toBe(customer_entry !== 'self')
      expect(
        notBuiltYet({
          customer_entry,
          tenancy: 'users',
        }),
      ).not.toContain('customer_entry')
    },
  )

  it('says a customer the team registers by phone alone cannot enter by a provider', () => {
    const answers: Partial<Answers> = {
      contact: 'phone',
      customer_entry: 'team',
      other_contact: 'none',
      tenancy: 'users',
    }

    expect(notBuiltYet(answers)).not.toContain('customer_entry')
    expect(
      notBuiltYet({
        ...answers,
        sign_in: [
          'google',
        ],
      }),
    ).toContain('customer_entry')
  })

  it.each([
    'no',
    'yes',
  ] as const)('builds the history of who did what, answered %s', (audit) => {
    expect(
      notBuiltYet({
        audit,
      }),
    ).not.toContain('audit')
  })

  it.each([
    'content_inputs',
    'content_translation',
  ] as const)('builds %s, answered either way', (id) => {
    for (const answer of [
      'no',
      'yes',
    ] as const) {
      expect(
        notBuiltYet({
          [id]: answer,
          locales: [
            'pt-br',
            'en',
          ],
        }),
      ).not.toContain(id)
    }
  })
})
