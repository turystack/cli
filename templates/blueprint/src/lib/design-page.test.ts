import { describe, expect, it } from 'vitest'

import {
  currentPage,
  type DesignContract,
  type DesignOperation,
  groupBySubject,
  matchesSearch,
  orderScenarios,
  pageStates,
  readableName,
} from './design-page'

function operation(
  name: string,
  scenarios: string[],
  overrides: Partial<DesignOperation> = {},
): DesignOperation {
  return {
    method: 'GET',
    operationId: `console.${name}`,
    path: `/api/v1/console/${name}`,
    scenario: 'default',
    scenarios,
    summary: name,
    ...overrides,
  }
}

describe('readableName', () => {
  it('reads a scenario and an OpenAPI tag as words', () => {
    expect(readableName('organization_setup')).toBe('Organization setup')
    expect(readableName('PartnerMember')).toBe('Partner member')
    expect(readableName('UserSocialIdentity')).toBe('User social identity')
    expect(readableName('OAuth')).toBe('OAuth')
    expect(readableName('backoffice')).toBe('Backoffice')
  })
})

describe('orderScenarios', () => {
  it('puts the common states first and the refusals of every route last', () => {
    expect(
      orderScenarios([
        'default',
        'alerts',
        'denied',
        'empty',
        'unauthorized',
      ]),
    ).toEqual([
      'default',
      'empty',
      'alerts',
      'denied',
      'unauthorized',
    ])
  })
})

describe('pageStates', () => {
  it('gives each read the state it has, and default to the others', () => {
    const states = pageStates([
      operation('list', [
        'default',
        'empty',
      ]),
      operation('count', [
        'default',
      ]),
      operation(
        'signOut',
        [
          'default',
          'error',
        ],
        {
          method: 'POST',
        },
      ),
    ])

    expect(
      states.map(({ applied, name }) => [
        name,
        applied,
      ]),
    ).toEqual([
      [
        'default',
        true,
      ],
      [
        'empty',
        false,
      ],
    ])
    expect(states[1]?.choices).toEqual([
      {
        operationId: 'console.list',
        scenario: 'empty',
      },
      {
        operationId: 'console.count',
        scenario: 'default',
      },
    ])
  })

  it('offers nothing when no read has another state', () => {
    expect(
      pageStates([
        operation('count', [
          'default',
          'unauthorized',
        ]),
      ]),
    ).toEqual([])
    expect(pageStates([])).toEqual([])
  })
})

describe('matchesSearch', () => {
  it('finds by name, path, subject and scenario, every word of it', () => {
    const member = {
      ...operation('listPartnerMembers', [
        'default',
        'organization_setup',
      ]),
      subject: 'PartnerMember',
    }

    for (const search of [
      '',
      'PARTNER',
      'partner member',
      'organization setup',
      'v1/console',
    ]) {
      expect(matchesSearch(member, search)).toBe(true)
    }
    expect(matchesSearch(member, 'partner invoice')).toBe(false)
  })
})

describe('groupBySubject', () => {
  it('sorts the subjects and keeps the order inside each one', () => {
    const items = [
      {
        id: 1,
        subject: 'User',
      },
      {
        id: 2,
        subject: 'Session',
      },
      {
        id: 3,
        subject: 'User',
      },
    ]

    expect(
      groupBySubject(items).map(([subject, group]) => [
        subject,
        group.map(({ id }) => id),
      ]),
    ).toEqual([
      [
        'Session',
        [
          2,
        ],
      ],
      [
        'User',
        [
          1,
          3,
        ],
      ],
    ])
  })
})

describe('currentPage', () => {
  const contract: DesignContract = {
    active: {},
    apps: [
      {
        origin: 'http://auth.shop.localhost:1356',
        page: '/sign-up',
        pages: [
          {
            operations: [
              operation('signUp', [
                'default',
              ]),
            ],
            path: '/sign-up',
            url: 'http://auth.shop.localhost:1356/sign-up?transaction_id=design',
          },
        ],
      },
    ],
    audiences: [],
    routes: 1,
    title: 'Shop',
  }

  it('reads the page of the origin that was reported, not of the entry', () => {
    const page = currentPage(
      contract,
      'http://console.shop.localhost:1356/',
      'http://auth.shop.localhost:1356/sign-up?step=2',
    )

    expect(page.url).toBe('http://auth.shop.localhost:1356/sign-up?step=2')
    expect(page.operations).toHaveLength(1)
  })

  it('starts on the entry of an app that called nothing yet', () => {
    expect(
      currentPage(contract, 'http://console.shop.localhost:1356/'),
    ).toEqual({
      operations: [],
      path: undefined,
      url: 'http://console.shop.localhost:1356/',
    })
  })
})
