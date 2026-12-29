import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import {
  checkDomainCode,
  invalidDomainCode,
  registerDomainCode,
  resolveDomainCode,
} from './domain-code.js'

async function rootWith(manifest: unknown): Promise<string> {
  const root = await mkdtemp(resolve(tmpdir(), 'turystack-domain-code-'))

  await writeFile(
    resolve(root, 'package.json'),
    `${JSON.stringify(manifest, null, 2)}\n`,
  )

  return root
}

describe('resolveDomainCode', () => {
  it('lowercases a three-letter prefix', () => {
    expect(resolveDomainCode('BIL', undefined)).toBe('bil')
  })

  it('names no code from a prefix that is not three letters', () => {
    expect(resolveDomainCode('DT', undefined)).toBeUndefined()
    expect(resolveDomainCode('ORDR', undefined)).toBeUndefined()
    expect(resolveDomainCode('B2B', undefined)).toBeUndefined()
  })

  it('takes --code when the prefix names none', () => {
    expect(resolveDomainCode('DT', 'dtr')).toBe('dtr')
  })

  it('accepts --code equal to the prefix lowercased, and refuses one that disagrees', () => {
    expect(resolveDomainCode('BIL', 'bil')).toBe('bil')
    expect(() => resolveDomainCode('BIL', 'bll')).toThrow(
      '--code bll disagrees with the rule id prefix BIL',
    )
  })
})

describe('invalidDomainCode', () => {
  it('accepts three lowercase letters', () => {
    expect(invalidDomainCode('ord')).toBeUndefined()
  })

  it('refuses a malformed code', () => {
    for (const code of [
      'or',
      'orde',
      'ORD',
      'o1d',
      'o-d',
    ]) {
      expect(invalidDomainCode(code)).toContain('three lowercase letters')
    }
  })

  it('refuses the codes of the library consumers', () => {
    expect(invalidDomainCode('ntf')).toContain(
      'reserved for the library consumer notifications/',
    )
    expect(invalidDomainCode('trl')).toContain(
      'reserved for the library consumer database-translation/',
    )
  })
})

describe('checkDomainCode', () => {
  it('accepts a code in a manifest that declares none yet', async () => {
    const root = await rootWith({
      name: 'acme',
    })

    expect(await checkDomainCode(root, 'order', 'ord')).toEqual([])
  })

  it('refuses a code another domain holds', async () => {
    const root = await rootWith({
      name: 'acme',
      turystack: {
        domainCodes: {
          iam: 'iam',
          ordering: 'ord',
        },
      },
    })

    const problems = await checkDomainCode(root, 'order', 'ord')

    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain('already gives it to the domain ordering')
  })

  it('refuses a reserved code before reading the manifest', async () => {
    const root = await rootWith({
      name: 'acme',
    })

    expect((await checkDomainCode(root, 'mail', 'ntf'))[0]).toContain(
      'reserved',
    )
  })

  it('accepts the domain already declared with the same code, refuses it with another', async () => {
    const root = await rootWith({
      name: 'acme',
      turystack: {
        domainCodes: {
          order: 'ord',
        },
      },
    })

    expect(await checkDomainCode(root, 'order', 'ord')).toEqual([])
    expect((await checkDomainCode(root, 'order', 'odr'))[0]).toContain(
      'already gives order the code "ord"',
    )
  })

  it('refuses a domainCodes that is not a map', async () => {
    const root = await rootWith({
      name: 'acme',
      turystack: {
        domainCodes: [
          'iam',
        ],
      },
    })

    expect((await checkDomainCode(root, 'order', 'ord'))[0]).toContain(
      'turystack.domainCodes is not a map',
    )
  })
})

describe('registerDomainCode', () => {
  it('creates turystack.domainCodes when the manifest has none, keeping the rest', async () => {
    const root = await rootWith({
      name: 'acme',
      scripts: {
        build: 'tsc -b',
      },
    })

    await registerDomainCode(root, 'order', 'ord')

    expect(
      JSON.parse(await readFile(resolve(root, 'package.json'), 'utf8')),
    ).toEqual({
      name: 'acme',
      scripts: {
        build: 'tsc -b',
      },
      turystack: {
        domainCodes: {
          order: 'ord',
        },
      },
    })
  })

  it('adds the code beside the others, sorted, keeping other turystack keys', async () => {
    const root = await rootWith({
      name: 'acme',
      turystack: {
        domainCodes: {
          iam: 'iam',
          shipping: 'shp',
        },
        other: true,
      },
    })

    await registerDomainCode(root, 'billing', 'bil')

    const manifest = JSON.parse(
      await readFile(resolve(root, 'package.json'), 'utf8'),
    )

    expect(Object.entries(manifest.turystack.domainCodes)).toEqual([
      [
        'billing',
        'bil',
      ],
      [
        'iam',
        'iam',
      ],
      [
        'shipping',
        'shp',
      ],
    ])
    expect(manifest.turystack.other).toBe(true)
  })

  it('leaves the file untouched when the domain already has this code', async () => {
    const root = await rootWith({
      name: 'acme',
      turystack: {
        domainCodes: {
          order: 'ord',
        },
      },
    })
    const path = resolve(root, 'package.json')

    await writeFile(
      path,
      '{"name":"acme","turystack":{"domainCodes":{"order":"ord"}}}',
    )
    await registerDomainCode(root, 'order', 'ord')

    expect(await readFile(path, 'utf8')).toBe(
      '{"name":"acme","turystack":{"domainCodes":{"order":"ord"}}}',
    )
  })
})
