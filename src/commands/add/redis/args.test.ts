import { describe, expect, it } from 'vitest'

import { parseAddRedisArgs } from './args.js'

describe('parseAddRedisArgs', () => {
  it('installs unless --skip-install, and registers nothing without --for', () => {
    expect(
      parseAddRedisArgs([
        'add',
        'redis',
      ]),
    ).toEqual({
      consumers: [],
      install: true,
      localRoot: undefined,
    })
    expect(
      parseAddRedisArgs([
        'add',
        'redis',
        '--skip-install',
        '--yes',
      ]).install,
    ).toBe(false)
  })

  it('reads --for as a list, spaced or inline', () => {
    expect(
      parseAddRedisArgs([
        'add',
        'redis',
        '--for',
        'cache,lock',
      ]).consumers,
    ).toEqual([
      'cache',
      'lock',
    ])
    expect(
      parseAddRedisArgs([
        'add',
        'redis',
        '--for=idempotency',
        '--local-root',
        '/src/turystack',
      ]),
    ).toEqual({
      consumers: [
        'idempotency',
      ],
      install: true,
      localRoot: '/src/turystack',
    })
  })

  it('refuses a library it does not know, and a --for with no value', () => {
    expect(() =>
      parseAddRedisArgs([
        'add',
        'redis',
        '--for',
        'cache,queue',
      ]),
    ).toThrow('--for takes cache, lock, idempotency, rate-limit (got "queue")')
    expect(() =>
      parseAddRedisArgs([
        'add',
        'redis',
        '--for',
        '--skip-install',
      ]),
    ).toThrow('--for requires a value')
  })

  it('refuses a name: the repository has one Redis', () => {
    expect(() =>
      parseAddRedisArgs([
        'add',
        'redis',
        'sessions',
      ]),
    ).toThrow('takes no name (got "sessions")')
  })
})
