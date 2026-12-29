import { describe, expect, it } from 'vitest'

import { parseAddDomainArgs } from './args.js'

describe('parseAddDomainArgs', () => {
  it('reads the domain name from the third positional', () => {
    expect(
      parseAddDomainArgs([
        'add',
        'domain',
        'order',
      ]).name,
    ).toBe('order')
  })

  it('leaves the name undefined so the prompt can ask', () => {
    expect(
      parseAddDomainArgs([
        'add',
        'domain',
      ]).name,
    ).toBeUndefined()
  })

  it('does not mistake a flag for the name', () => {
    expect(
      parseAddDomainArgs([
        'add',
        'domain',
        '--yes',
      ]).name,
    ).toBeUndefined()
  })

  it('installs by default and honours --skip-install', () => {
    expect(
      parseAddDomainArgs([
        'add',
        'domain',
        'order',
      ]).install,
    ).toBe(true)
    expect(
      parseAddDomainArgs([
        'add',
        'domain',
        'order',
        '--skip-install',
      ]).install,
    ).toBe(false)
  })

  it('reads the first entity from --entity, and leaves it undefined so the prompt can ask', () => {
    expect(
      parseAddDomainArgs([
        'add',
        'domain',
        'billing',
        '--entity',
        'subscription',
      ]).entity,
    ).toBe('subscription')
    expect(
      parseAddDomainArgs([
        'add',
        'domain',
        'billing',
      ]).entity,
    ).toBeUndefined()
    expect(() =>
      parseAddDomainArgs([
        'add',
        'domain',
        'billing',
        '--entity',
      ]),
    ).toThrow(/requires a value/u)
  })

  it('reads the domain code from --code, and leaves it undefined so the prefix gives it', () => {
    expect(
      parseAddDomainArgs([
        'add',
        'domain',
        'data-transfer',
        '--code',
        'dtr',
      ]).code,
    ).toBe('dtr')
    expect(
      parseAddDomainArgs([
        'add',
        'domain',
        'billing',
      ]).code,
    ).toBeUndefined()
    expect(() =>
      parseAddDomainArgs([
        'add',
        'domain',
        'billing',
        '--code',
      ]),
    ).toThrow(/requires a value/u)
  })

  it('reads the id prefix of the entity table from --id-prefix, and leaves it undefined so the prompt can ask', () => {
    expect(
      parseAddDomainArgs([
        'add',
        'domain',
        'billing',
        '--id-prefix',
        'sub',
      ]).idPrefix,
    ).toBe('sub')
    expect(
      parseAddDomainArgs([
        'add',
        'domain',
        'billing',
      ]).idPrefix,
    ).toBeUndefined()
    expect(() =>
      parseAddDomainArgs([
        'add',
        'domain',
        'billing',
        '--id-prefix',
      ]),
    ).toThrow(/requires a value/u)
  })

  it('refuses --local-root with no value', () => {
    expect(() =>
      parseAddDomainArgs([
        'add',
        'domain',
        'order',
        '--local-root',
      ]),
    ).toThrow(/requires a value/u)
  })
})
