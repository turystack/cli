import { existsSync } from 'node:fs'
import { readdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { afterEach, describe, expect, it } from 'vitest'

import { runSkills } from './skills.js'
import { SKILL_IDS } from './types.js'

const REPOSITORY_ROOT = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
  '..',
  '..',
)

const temporaryDirectories: string[] = []

function createTestDirectory(label: string): string {
  const directory = resolve(
    tmpdir(),
    `turystack-cli-skills-${label}-${process.pid}-${Date.now()}`,
  )
  temporaryDirectories.push(directory)

  return directory
}

afterEach(async () => {
  await Promise.all(
    temporaryDirectories.splice(0).map((directory) =>
      rm(directory, {
        force: true,
        recursive: true,
      }),
    ),
  )
})

/**
 * Every case here installs from the Turystack source tree, so every case needs
 * it. Without the guard they all failed wherever only this repository is
 * checked out — which is every CI run, where they were the reason nothing was
 * ever published.
 */
const HAS_SOURCE_ROOT = existsSync(
  resolve(REPOSITORY_ROOT, 'backend-pattern-skill/SKILL.md'),
)

describe.skipIf(!HAS_SOURCE_ROOT)('runSkills', () => {
  it('copies every section into .claude/skills under the skill name', async () => {
    const workingDirectory = createTestDirectory('claude')

    await runSkills({
      agents: [
        'claude',
      ],
      localRoot: REPOSITORY_ROOT,
      skills: [
        'backend',
      ],
      workingDirectory,
    })

    const target = resolve(
      workingDirectory,
      '.claude/skills/turystack-backend-pattern',
    )
    const written = (await readdir(target)).sort()
    const source = (
      await readdir(resolve(REPOSITORY_ROOT, 'backend-pattern-skill'))
    )
      .filter((entry) => {
        const markdown = entry.endsWith('.md')

        return markdown && entry !== 'README.md'
      })
      .sort()

    expect(written).toEqual(source)
    expect(written).toContain('SKILL.md')
    expect(written).toContain('00-overview.md')
  })

  it('excludes README.md, which is a repository index rather than a section', async () => {
    const workingDirectory = createTestDirectory('readme')

    await runSkills({
      agents: [
        'claude',
      ],
      localRoot: REPOSITORY_ROOT,
      skills: [
        'frontend',
      ],
      workingDirectory,
    })

    const written = await readdir(
      resolve(workingDirectory, '.claude/skills/turystack-frontend-pattern'),
    )

    expect(written).not.toContain('README.md')
  })

  it('installs the blueprint skill with its per-tab sections', async () => {
    const workingDirectory = createTestDirectory('blueprint')

    const [installed] = await runSkills({
      agents: [
        'claude',
      ],
      localRoot: REPOSITORY_ROOT,
      skills: [
        'blueprint',
      ],
      workingDirectory,
    })

    const skill = resolve(
      workingDirectory,
      '.claude/skills/turystack-blueprint',
    )

    await expect(
      readFile(resolve(skill, 'SKILL.md'), 'utf8'),
    ).resolves.toContain('name: turystack-blueprint\n')
    expect((await readdir(skill)).sort()).toEqual([
      '01-overview.md',
      '02-domains.md',
      '03-data-modelling.md',
      '04-generated.md',
      '05-sources.md',
      'SKILL.md',
    ])
    // SKILL.md and the five sections: the summary counts what was written.
    expect(installed?.files).toBe(6)
  })

  it('installs every skill with every skill and every file it points at', async () => {
    const workingDirectory = createTestDirectory('create')

    await runSkills({
      agents: [
        'claude',
      ],
      localRoot: REPOSITORY_ROOT,
      skills: SKILL_IDS,
      workingDirectory,
    })

    const root = resolve(workingDirectory, '.claude/skills')
    const missing: string[] = []
    let cited = 0

    for (const skill of await readdir(root)) {
      const entries = await readdir(resolve(root, skill))

      for (const section of entries.filter((entry) => entry.endsWith('.md'))) {
        const source = await readFile(resolve(root, skill, section), 'utf8')

        for (const [file] of source.matchAll(
          /(?<![\w/.])(?:examples|flow)\/[\w./-]+\.\w+/gu,
        )) {
          cited += 1

          if (!existsSync(resolve(root, skill, file))) {
            missing.push(`${skill}/${section} → ${file}`)
          }
        }
      }
    }

    expect(cited).toBeGreaterThan(100)
    expect(missing).toEqual([])

    const harness = await readdir(resolve(root, 'turystack-harness'))
    const named = new Set<string>()

    for (const section of harness.filter((entry) => entry.endsWith('.md'))) {
      const source = await readFile(
        resolve(root, 'turystack-harness', section),
        'utf8',
      )

      for (const [name] of source.matchAll(
        /turystack-(?:[a-z]+-)*pattern\b|turystack-code-review\b|turystack-product-discovery\b/gu,
      )) {
        named.add(name)
      }
    }

    expect(named).toContain('turystack-ux-pattern')
    expect(named).toContain('turystack-code-review')
    expect(named).toContain('turystack-product-discovery')
    expect(
      [
        ...named,
      ].filter((name) => !existsSync(resolve(root, name, 'SKILL.md'))),
    ).toEqual([])
    expect(
      (
        await readdir(root, {
          recursive: true,
        })
      ).filter((entry) => entry.endsWith('.DS_Store')),
    ).toEqual([])
  })

  it('installs into both agent directories at once', async () => {
    const workingDirectory = createTestDirectory('both')

    const installed = await runSkills({
      agents: [
        'claude',
        'codex',
      ],
      localRoot: REPOSITORY_ROOT,
      skills: [
        'frontend-primitives',
      ],
      workingDirectory,
    })

    expect(installed).toHaveLength(2)

    const name = 'turystack-frontend-primitives-pattern'

    await expect(
      readFile(
        resolve(workingDirectory, '.claude/skills', name, 'SKILL.md'),
        'utf8',
      ),
    ).resolves.toContain('name: turystack-frontend-primitives-pattern')
    await expect(
      readFile(
        resolve(workingDirectory, '.codex/skills', name, 'SKILL.md'),
        'utf8',
      ),
    ).resolves.toContain('name: turystack-frontend-primitives-pattern')
  })

  it('writes section content byte-for-byte from the source package', async () => {
    const workingDirectory = createTestDirectory('content')

    await runSkills({
      agents: [
        'claude',
      ],
      localRoot: REPOSITORY_ROOT,
      skills: [
        'backend',
      ],
      workingDirectory,
    })

    const expected = await readFile(
      resolve(REPOSITORY_ROOT, 'backend-pattern-skill/00-overview.md'),
      'utf8',
    )
    const actual = await readFile(
      resolve(
        workingDirectory,
        '.claude/skills/turystack-backend-pattern/00-overview.md',
      ),
      'utf8',
    )

    expect(actual).toBe(expected)
  })

  it('installs all three skills when every id is selected', async () => {
    const workingDirectory = createTestDirectory('all')

    const installed = await runSkills({
      agents: [
        'codex',
      ],
      localRoot: REPOSITORY_ROOT,
      skills: [
        'backend',
        'frontend',
        'frontend-primitives',
      ],
      workingDirectory,
    })

    expect(installed).toHaveLength(3)
    expect(
      (await readdir(resolve(workingDirectory, '.codex/skills'))).sort(),
    ).toEqual([
      'turystack-backend-pattern',
      'turystack-frontend-pattern',
      'turystack-frontend-primitives-pattern',
    ])
  })

  it('installs the project harness under its canonical name', async () => {
    const workingDirectory = createTestDirectory('harness')

    await runSkills({
      agents: [
        'claude',
      ],
      localRoot: REPOSITORY_ROOT,
      skills: [
        'harness',
      ],
      workingDirectory,
    })

    await expect(
      readFile(
        resolve(workingDirectory, '.claude/skills/turystack-harness/SKILL.md'),
        'utf8',
      ),
    ).resolves.toContain('name: "turystack-harness"')
  })

  /**
   * A skill's page travels too, byte for byte.
   *
   * `flow/index.html` explains the flow to whoever opens the harness in their
   * own repository — it belongs to no project, so nothing rewrites it.
   */
  it("ships the harness's flow page, and does not rewrite it", async () => {
    const workingDirectory = createTestDirectory('flow')

    await runSkills({
      agents: [
        'claude',
      ],
      localRoot: REPOSITORY_ROOT,
      skills: [
        'harness',
      ],
      workingDirectory,
    })

    const written = await readFile(
      resolve(
        workingDirectory,
        '.claude/skills/turystack-harness/flow/index.html',
      ),
      'utf8',
    )
    const source = await readFile(
      resolve(REPOSITORY_ROOT, 'harness-skill/flow/index.html'),
      'utf8',
    )

    expect(written).toContain('How a change gets made')
    expect(written).toBe(source)
  })

  it('rejects an empty target selection', async () => {
    await expect(
      runSkills({
        agents: [],
        localRoot: REPOSITORY_ROOT,
        skills: [
          'backend',
        ],
        workingDirectory: createTestDirectory('empty'),
      }),
    ).rejects.toThrow('Select at least one target')
  })
})
