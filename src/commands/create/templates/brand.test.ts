import { describe, expect, it } from 'vitest'

import { DEFAULT_FEATURES } from '../questions/features.js'
import {
  BRAND_ASSETS,
  brandOf,
  contrastOf,
  foregroundOn,
  generateBrandFiles,
} from './brand.js'

const files = generateBrandFiles({
  brand: {
    color: '#0b6bcb',
    product: 'Vento & Mar',
  },
  devDependencies: {
    typescript: '^7.0.2',
  },
  features: DEFAULT_FEATURES,
  scope: '@acme',
})

describe('generateBrandFiles', () => {
  it('writes one package: the data, the marks, the constants, the e-mail brand and its test', () => {
    expect(Object.keys(files).sort()).toEqual([
      'README.md',
      'biome.jsonc',
      'package.json',
      ...BRAND_ASSETS.map((asset) => `public/${asset}`),
      'src/brand.constants.ts',
      'src/brand.json',
      'src/email-brand.test.ts',
      'src/email-brand.ts',
      'src/index.ts',
      'tsconfig.build.json',
      'tsconfig.json',
      'vitest.config.ts',
    ])
  })

  it('is born with the name and the colour answered, every colour hex — what an e-mail client reads', () => {
    const data = JSON.parse(files['src/brand.json'] ?? '{}')

    expect(data.name).toBe('Vento & Mar')
    expect(data.colors.primary).toBe('#0B6BCB')

    for (const colour of Object.values(data.colors)) {
      expect(colour).toMatch(/^#[0-9A-F]{6}$/u)
    }
  })

  it('draws the mark in the colour with the initial, and the wordmark with the name escaped', () => {
    expect(files['public/mark.svg']).toContain('fill="#0B6BCB"')
    expect(files['public/mark.svg']).toContain('>V</text>')
    expect(files['public/logo.svg']).toContain('>Vento &amp; Mar</text>')
  })

  it('exports its data for the theme’s build and its source for the apps', () => {
    const manifest = JSON.parse(files['package.json'] ?? '{}')

    expect(manifest.name).toBe('@acme/brand')
    expect(manifest.exports['./brand.json']).toBe('./src/brand.json')
    expect(Object.keys(manifest.exports['.'])).toEqual([
      'types',
      'development',
      'import',
      'default',
    ])
    expect(manifest.scripts.test).toBe('vitest run')
  })
})

describe('foregroundOn', () => {
  it('writes in the ink a person can read on the colour', () => {
    expect(foregroundOn('#14161B')).toBe('#FFFFFF')
    expect(foregroundOn('#FACC15')).toBe('#14161B')

    for (const color of [
      '#0B6BCB',
      '#16A34A',
      '#DC2626',
      '#F97316',
    ]) {
      const { primary, primaryForeground } = brandOf({
        color,
        product: 'Acme',
      }).colors

      expect(contrastOf(primary, primaryForeground)).toBeGreaterThanOrEqual(4)
    }
  })
})
