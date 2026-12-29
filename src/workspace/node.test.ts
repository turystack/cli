import { describe, expect, it } from 'vitest'

import { assertSupportedNode, nodeMajor, REQUIRED_NODE_MAJOR } from './node.js'

/**
 * The repository `create` writes requires Node >=24 (portless), and pnpm only
 * warns about it. `create` and every `add` refuse below it, before writing.
 */
describe('assertSupportedNode', () => {
  it.each([
    'create',
    'add',
  ])(
    'refuses %s on Node 22, naming the version found and the one required',
    (command) => {
      expect(() => assertSupportedNode(command, '22.22.0')).toThrow(
        `turystack ${command} needs Node 24 or newer (found v22.22.0, required >=24)`,
      )
      expect(() => assertSupportedNode(command, '22.22.0')).toThrow(
        'Nothing was written',
      )
    },
  )

  it.each([
    '24.0.0',
    'v24.14.1',
    '25.1.0',
  ])('lets create and add run on %s', (version) => {
    expect(() => assertSupportedNode('create', version)).not.toThrow()
    expect(() => assertSupportedNode('add', version)).not.toThrow()
  })

  it('refuses a version it cannot read rather than guessing', () => {
    expect(() => assertSupportedNode('create', 'unknown')).toThrow(
      'found unknown',
    )
  })

  it.each([
    'skills',
    undefined,
  ])('leaves %s alone: it writes no repository', (command) => {
    expect(() => assertSupportedNode(command, '20.12.0')).not.toThrow()
  })

  it('is the version the generated manifest requires', () => {
    expect(REQUIRED_NODE_MAJOR).toBe(24)
  })
})

describe('nodeMajor', () => {
  it('reads the major with or without the v', () => {
    expect(nodeMajor('v24.14.1')).toBe(24)
    expect(nodeMajor('22.22.0')).toBe(22)
    expect(nodeMajor('nightly')).toBeUndefined()
  })
})
