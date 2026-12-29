import { describe, expect, it } from 'vitest'

import type { Features } from '../questions/features.js'
import { resolveConditions, resolveTree } from './conditions.js'

const PHONE: Features = new Set([
  'phone',
])

function resolved(source: string[], features: Features = PHONE) {
  return resolveConditions(source.join('\n'), features, 'a.ts')
}

describe('the marks of a template', () => {
  it('keep the side that holds, and leave no mark behind', () => {
    expect(
      resolved([
        'a',
        '  // turystack:if phone',
        'phone',
        '  // turystack:else',
        'no phone',
        '  // turystack:end',
        'b',
      ]),
    ).toBe('a\nphone\nb')
  })

  it('nest: what is inside a closed block stays out', () => {
    expect(
      resolved([
        '// turystack:if email',
        '// turystack:if phone',
        'both',
        '// turystack:else',
        'email alone',
        '// turystack:end',
        '// turystack:else',
        'no email',
        '// turystack:end',
      ]),
    ).toBe('no email')
  })

  it('read negation, and, or', () => {
    expect(
      resolved([
        '// turystack:if email || phone && !workspaces',
        'yes',
        '// turystack:end',
      ]),
    ).toBe('yes')
  })

  it.each([
    '# turystack:if email',
    '-- turystack:if email',
    '/* turystack:if email */',
    '{/* turystack:if email */}',
    '<!-- turystack:if email -->',
  ])('are read in %s', (mark) => {
    expect(
      resolved([
        mark,
        'gone',
        '// turystack:end',
        'kept',
      ]),
    ).toBe('kept')
  })

  it('leave the whole file out by its first line', () => {
    expect(
      resolveTree(
        {
          'company.ts': '// turystack:file-if company\nexport {}',
          'phone.ts': '// turystack:file-if phone\nexport {}',
        },
        PHONE,
      ),
    ).toEqual({
      'phone.ts': 'export {}',
    })
  })

  it.each([
    [
      '// turystack:if telephone\n// turystack:end',
      'a.ts:1: "telephone" is not a feature',
    ],
    [
      '// turystack:if phone',
      'never closed',
    ],
    [
      '// turystack:end',
      'without a turystack:if',
    ],
    [
      '// turystack:if phone\n// turystack:else\n// turystack:else\n// turystack:end',
      'a second turystack:else',
    ],
    [
      'a\n// turystack:file-if phone',
      'goes on the first line',
    ],
  ])('fail loudly: %s', (source, message) => {
    expect(() => resolveConditions(source, PHONE, 'a.ts')).toThrow(message)
  })

  it('leave the other marks of the CLI alone', () => {
    expect(
      resolved([
        '    // turystack:infra-sites',
      ]),
    ).toBe('    // turystack:infra-sites')
  })
})
