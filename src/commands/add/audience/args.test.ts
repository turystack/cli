import { describe, expect, it } from 'vitest'

import { parseAddAudienceArgs } from './args.js'

describe('parseAddAudienceArgs', () => {
  it('reads the audience name from the third positional', () => {
    expect(
      parseAddAudienceArgs([
        'add',
        'audience',
        'console',
      ]).name,
    ).toBe('console')
  })

  it('leaves the name undefined so the prompt can ask', () => {
    expect(
      parseAddAudienceArgs([
        'add',
        'audience',
      ]).name,
    ).toBeUndefined()
  })

  it('does not mistake a flag for the name', () => {
    expect(
      parseAddAudienceArgs([
        'add',
        'audience',
        '--yes',
      ]).name,
    ).toBeUndefined()
  })

  it('reads --local-root', () => {
    const parsed = parseAddAudienceArgs([
      'add',
      'audience',
      'console',
      '--local-root',
      '/src/turystack',
    ])

    expect(parsed.localRoot).toBe('/src/turystack')
  })

  it('reads the permission namespace the audience checks', () => {
    expect(
      parseAddAudienceArgs([
        'add',
        'audience',
        'member',
        '--permissions',
        'customer',
      ]).permissions,
    ).toBe('customer')
    expect(
      parseAddAudienceArgs([
        'add',
        'audience',
        'member',
      ]).permissions,
    ).toBeUndefined()
  })

  it('reads what the app is, who may open it and who uses it', () => {
    expect(
      parseAddAudienceArgs([
        'add',
        'audience',
        'shop',
        '--platform',
        'both',
        '--access=public',
        '--people',
        'customer',
      ]),
    ).toMatchObject({
      access: 'public',
      people: 'customer',
      platform: 'both',
    })
  })

  it('leaves what no flag answered open, so it is asked', () => {
    const parsed = parseAddAudienceArgs([
      'add',
      'audience',
      'shop',
    ])

    expect([
      parsed.access,
      parsed.people,
      parsed.platform,
    ]).toEqual([
      undefined,
      undefined,
      undefined,
    ])
  })

  it('refuses a choice that does not exist, saying the ones that do', () => {
    expect(() =>
      parseAddAudienceArgs([
        'add',
        'audience',
        'shop',
        '--platform',
        'ios',
      ]),
    ).toThrow('--platform takes web, native, both; "ios" is none of them')
  })
})
