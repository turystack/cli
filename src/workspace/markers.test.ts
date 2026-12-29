import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import { containsLines, findMissingMarkers, insertBefore } from './markers.js'

async function file(source: string): Promise<string> {
  const directory = await mkdtemp(resolve(tmpdir(), 'turystack-markers-'))
  const path = resolve(directory, 'index.ts')

  await writeFile(path, source, 'utf8')

  return path
}

const BARREL = `import suborders from './suborders/index.js'

// turystack:i18n-imports
export default {
  suborders,
  // turystack:i18n-namespaces
} as const
`

const MAIN = `await Server.create(AppModule, (config) => ({
  cors: {
    origins: [
      config.get('WORKSHOP_ORIGIN'),
      // turystack:audience-cors
    ],
  },
  projects: [
    {
      name: 'workshop',
      prefix: 'workshop',
      title: 'Workshop API',
    },
    // turystack:audience-projects
  ],
}))
`

describe('insertBefore', () => {
  /**
   * `suborders,` contains `orders,`: a substring check read the new domain as
   * registered and skipped it, while the command printed ✓.
   */
  it('registers orders when suborders is already there', async () => {
    const path = await file(BARREL)

    await insertBefore(
      path,
      '// turystack:i18n-imports',
      "import orders from './orders/index.js'",
    )
    await insertBefore(path, '  // turystack:i18n-namespaces', '  orders,')

    const source = await readFile(path, 'utf8')

    expect(source).toContain(
      "import orders from './orders/index.js'\n// turystack:i18n-imports",
    )
    expect(source).toContain('  suborders,\n  orders,\n')
  })

  it('registers SHOP_ORIGIN and the shop project when workshop is already there', async () => {
    const path = await file(MAIN)

    await insertBefore(
      path,
      '      // turystack:audience-cors',
      "      config.get('SHOP_ORIGIN'),",
    )
    await insertBefore(
      path,
      '    // turystack:audience-projects',
      `    {
      name: 'shop',
      prefix: 'shop',
      title: 'Shop API',
    },`,
    )

    const source = await readFile(path, 'utf8')

    expect(source).toContain(
      "config.get('WORKSHOP_ORIGIN'),\n      config.get('SHOP_ORIGIN'),",
    )
    expect(source).toContain("name: 'shop',")
  })

  /**
   * `  SHOP_ORIGIN: ORIGIN_SCHEMA,` is a substring of the WORKSHOP line, so
   * the shop origin was never added to the config schema — the API then
   * refused to boot without it.
   */
  it('registers SHOP_ORIGIN in the config schema when WORKSHOP_ORIGIN is there', async () => {
    const path = await file(`export const configSchema = defineConfigSchema({
  WORKSHOP_ORIGIN: ORIGIN_SCHEMA,
  // turystack:audience-origins
})
`)

    await insertBefore(
      path,
      '  // turystack:audience-origins',
      '  SHOP_ORIGIN: ORIGIN_SCHEMA,',
    )

    expect(await readFile(path, 'utf8')).toContain(
      '  WORKSHOP_ORIGIN: ORIGIN_SCHEMA,\n  SHOP_ORIGIN: ORIGIN_SCHEMA,\n',
    )
  })

  it('registers once when the same line is inserted twice', async () => {
    const path = await file(BARREL)

    await insertBefore(path, '  // turystack:i18n-namespaces', '  orders,')
    await insertBefore(path, '  // turystack:i18n-namespaces', '  orders,')

    expect(
      (await readFile(path, 'utf8')).match(/^ {2}orders,$/gmu),
    ).toHaveLength(1)
  })

  it('names the file and the marker when the marker is gone', async () => {
    const path = await file('export default {}\n')

    await expect(
      insertBefore(path, '  // turystack:i18n-namespaces', '  orders,'),
    ).rejects.toThrow('turystack:i18n-namespaces')
  })
})

describe('containsLines', () => {
  it('matches whole lines, ignoring indentation', () => {
    expect(containsLines('    orders,\n', '  orders,')).toBe(true)
    expect(containsLines('  suborders,\n', '  orders,')).toBe(false)
  })

  it('matches a block only when its lines are consecutive', () => {
    expect(containsLines('{\nname: a,\n}\n', '{\nname: a,\n}')).toBe(true)
    expect(containsLines('{\nname: a,\nx,\n}\n', '{\nname: a,\n}')).toBe(false)
  })
})

describe('findMissingMarkers', () => {
  it('lists every missing marker and missing file, and nothing that is there', async () => {
    const path = await file(BARREL)
    const gone = resolve(path, '..', 'gone.ts')

    expect(
      await findMissingMarkers([
        {
          marker: '// turystack:i18n-imports',
          path,
        },
        {
          marker: '  // turystack:audience-cors',
          path,
        },
        {
          marker: '// turystack:i18n-imports',
          path: gone,
        },
      ]),
    ).toEqual([
      `${path}: // turystack:audience-cors`,
      `${gone}: file not found`,
    ])
  })
})
