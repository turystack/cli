import { describe, expect, it } from 'vitest'

import { parseAddDynamodbArgs } from './args.js'

describe('parseAddDynamodbArgs', () => {
  it('installs unless --skip-install', () => {
    expect(
      parseAddDynamodbArgs([
        'add',
        'dynamodb',
      ]).install,
    ).toBe(true)
    expect(
      parseAddDynamodbArgs([
        'add',
        'dynamodb',
        '--skip-install',
        '--yes',
      ]).install,
    ).toBe(false)
  })

  it('refuses a name: the repository has one DynamoDB', () => {
    expect(() =>
      parseAddDynamodbArgs([
        'add',
        'dynamodb',
        'orders',
      ]),
    ).toThrow('takes no name (got "orders")')
  })
})
