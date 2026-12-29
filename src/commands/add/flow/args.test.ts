import { describe, expect, it } from 'vitest'

import { parseAddFlowArgs } from './args.js'

describe('parseAddFlowArgs', () => {
  it('reads the context, the operation and what it calls, in order', () => {
    expect(
      parseAddFlowArgs([
        'add',
        'flow',
        '--local-root',
        '/src',
        'order/create-order',
        '--calls',
        'iam/get-organization, billing/create-order',
        '--skip-install',
      ]),
    ).toEqual({
      calls: [
        'iam/get-organization',
        'billing/create-order',
      ],
      context: 'order',
      install: false,
      localRoot: '/src',
      operation: 'create-order',
    })
  })

  it.each([
    [
      'no name',
      [],
    ],
    [
      'no operation',
      [
        'order',
      ],
    ],
    [
      'three levels',
      [
        'order/item/create',
      ],
    ],
    [
      'two names',
      [
        'order/create-order',
        'order/pay-order',
      ],
    ],
  ])('refuses %s with the usage', (_, names) => {
    expect(() =>
      parseAddFlowArgs([
        'add',
        'flow',
        ...names,
      ]),
    ).toThrow('Usage: turystack add flow <context>/<operation>')
  })
})
