import { describe, expect, it } from 'vitest'

import { parseAddSearchIndexArgs } from './args.js'

describe('parseAddSearchIndexArgs', () => {
  it('reads the domain and the index from the two positionals', () => {
    const parsed = parseAddSearchIndexArgs([
      'add',
      'search-index',
      'catalog',
      'product',
    ])

    expect(parsed.domain).toBe('catalog')
    expect(parsed.name).toBe('product')
  })

  it('leaves what is missing undefined so the prompt can ask', () => {
    const parsed = parseAddSearchIndexArgs([
      'add',
      'search-index',
      'catalog',
    ])

    expect(parsed.domain).toBe('catalog')
    expect(parsed.name).toBeUndefined()
  })

  it('never reads a flag or its value as a positional', () => {
    const parsed = parseAddSearchIndexArgs([
      'add',
      'search-index',
      '--local-root',
      '/src/turystack',
      'catalog',
      '--yes',
      'product',
    ])

    expect(parsed.domain).toBe('catalog')
    expect(parsed.name).toBe('product')
    expect(parsed.localRoot).toBe('/src/turystack')
    expect(parsed.yes).toBe(true)
  })

  it('reads --id-prefix, and never its value as a positional', () => {
    const parsed = parseAddSearchIndexArgs([
      'add',
      'search-index',
      '--id-prefix',
      'ori',
      'catalog',
      'order_item',
    ])

    expect(parsed.idPrefix).toBe('ori')
    expect(parsed.domain).toBe('catalog')
    expect(parsed.name).toBe('order_item')
    expect(
      parseAddSearchIndexArgs([
        'add',
        'search-index',
        'catalog',
        'product',
      ]).idPrefix,
    ).toBeUndefined()
  })

  it('reads --skip-install', () => {
    expect(
      parseAddSearchIndexArgs([
        'add',
        'search-index',
        'catalog',
        'product',
        '--skip-install',
      ]).install,
    ).toBe(false)
  })
})
