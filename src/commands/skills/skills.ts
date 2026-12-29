import {
  access,
  cp,
  mkdir,
  readdir,
  readFile,
  writeFile,
} from 'node:fs/promises'
import { createRequire } from 'node:module'
import { basename, dirname, resolve } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

import { isTTY, note, outro, spinner } from '@clack/prompts'

import type {
  AgentTarget,
  InstalledSkill,
  SkillId,
  SkillsOptions,
} from './types.js'

type TaskStatus = {
  error(message: string): void
  start(message: string): void
  stop(message: string): void
}

const CLI_DIRECTORY = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../../..',
)
const require = createRequire(import.meta.url)

export const AGENT_DIRECTORY: Record<AgentTarget, string> = {
  claude: '.claude/skills',
  codex: '.codex/skills',
}

/**
 * Every skill is law: installed under its canonical name and rewritten on
 * every install. A project reads it and never edits it, so a newer version is
 * always an improvement. What the product itself does lives in `blueprint/`,
 * not in a skill.
 */
type SkillPackage = {
  directory: string
  /** The installed folder name. */
  name: string
  packageName: string
}

export const SKILL_PACKAGE: Record<SkillId, SkillPackage> = {
  architecture: {
    directory: 'architecture-pattern-skill',
    name: 'turystack-architecture-pattern',
    packageName: '@turystack/architecture-pattern',
  },
  backend: {
    directory: 'backend-pattern-skill',
    name: 'turystack-backend-pattern',
    packageName: '@turystack/backend-pattern',
  },
  blueprint: {
    directory: 'blueprint-skill',
    name: 'turystack-blueprint',
    packageName: '@turystack/blueprint',
  },
  'code-review': {
    directory: 'code-review-skill',
    name: 'turystack-code-review',
    packageName: '@turystack/code-review',
  },
  frontend: {
    directory: 'frontend-pattern-skill',
    name: 'turystack-frontend-pattern',
    packageName: '@turystack/frontend-pattern',
  },
  'frontend-primitives': {
    directory: 'frontend-primitives-pattern-skill',
    name: 'turystack-frontend-primitives-pattern',
    packageName: '@turystack/frontend-primitives-pattern',
  },
  harness: {
    directory: 'harness-skill',
    name: 'turystack-harness',
    packageName: '@turystack/harness',
  },
  modeling: {
    directory: 'modeling-pattern-skill',
    name: 'turystack-modeling-pattern',
    packageName: '@turystack/modeling-pattern',
  },
  'product-discovery': {
    directory: 'product-discovery-skill',
    name: 'turystack-product-discovery',
    packageName: '@turystack/product-discovery',
  },
  'proof-mode': {
    directory: 'proof-mode-skill',
    name: 'turystack-proof-mode',
    packageName: '@turystack/proof-mode',
  },
  ux: {
    directory: 'ux-pattern-skill',
    name: 'turystack-ux-pattern',
    packageName: '@turystack/ux-pattern',
  },
}

function createTaskStatus(): TaskStatus {
  const interactiveTerminal = isTTY(process.stdout)

  if (interactiveTerminal) {
    return spinner()
  }

  return {
    error(message) {
      process.stdout.write(`✖ ${message}\n`)
    },
    start(message) {
      process.stdout.write(`→ ${message}\n`)
    },
    stop(message) {
      process.stdout.write(`✓ ${message}\n`)
    },
  }
}

export async function exists(path: string): Promise<boolean> {
  try {
    await access(path)
    return true
  } catch {
    return false
  }
}

export async function findLocalRoot(
  explicit?: string,
): Promise<string | undefined> {
  const candidates = [
    explicit,
    process.env.TURYSTACK_LOCAL_ROOT,
    resolve(CLI_DIRECTORY, '..'),
  ].filter((item): item is string => Boolean(item))

  for (const candidate of candidates) {
    const root = resolve(candidate)

    const holdsTheSkills = await exists(
      resolve(root, 'backend-pattern-skill/SKILL.md'),
    )

    if (holdsTheSkills) {
      return root
    }
  }

  return undefined
}

export async function resolveSource(
  skill: SkillId,
  localRoot: string | undefined,
): Promise<string> {
  const entry = SKILL_PACKAGE[skill]

  if (localRoot) {
    const local = resolve(localRoot, entry.directory)

    const localSkillExists = await exists(resolve(local, 'SKILL.md'))

    if (localSkillExists) {
      return local
    }
  }

  try {
    return dirname(require.resolve(`${entry.packageName}/SKILL.md`))
  } catch {
    throw new Error(
      `Cannot find ${entry.packageName}. Install it or pass --local-root <path>.`,
    )
  }
}

/**
 * The folders a skill ships beside its sections — the harness's `flow`, the
 * captures the UX pattern points at —: what its package publishes besides the
 * markdown, so a folder a new section cites is never left behind.
 */
async function shippedDirectories(source: string): Promise<string[]> {
  const manifest = JSON.parse(
    await readFile(resolve(source, 'package.json'), 'utf8'),
  ) as {
    files: string[]
  }

  return manifest.files.filter((entry) => !entry.endsWith('.md'))
}

/** Section files plus SKILL.md; README.md is a repository index, not a section. */
async function readSections(source: string): Promise<Map<string, string>> {
  const entries = await readdir(source)
  const sections = new Map<string, string>()

  for (const entry of entries.sort()) {
    const markdown = entry.endsWith('.md')

    if (!markdown || entry === 'README.md') {
      continue
    }

    sections.set(entry, await readFile(resolve(source, entry), 'utf8'))
  }

  const hasSkillFile = sections.has('SKILL.md')

  if (!hasSkillFile) {
    throw new Error(`No SKILL.md found in ${source}`)
  }

  return sections
}

export async function runSkills(
  options: SkillsOptions,
): Promise<InstalledSkill[]> {
  if (options.agents.length === 0) {
    throw new Error('Select at least one target: --claude and/or --codex')
  }

  if (options.skills.length === 0) {
    throw new Error('Select at least one skill via --skills')
  }

  const localRoot = await findLocalRoot(options.localRoot)
  const task = createTaskStatus()
  const installed: InstalledSkill[] = []

  task.start('Installing skills')

  try {
    for (const skill of options.skills) {
      const entry = SKILL_PACKAGE[skill]
      const source = await resolveSource(skill, localRoot)

      for (const agent of options.agents) {
        const target = resolve(
          options.workingDirectory,
          AGENT_DIRECTORY[agent],
          entry.name,
        )
        const sections = await readSections(source)

        await mkdir(target, {
          recursive: true,
        })

        for (const [file, contents] of sections) {
          await writeFile(resolve(target, file), contents, 'utf8')
        }

        let files = sections.size

        // Copied as they are: they belong to no project.
        for (const directory of await shippedDirectories(source)) {
          const destination = resolve(target, directory)

          await cp(resolve(source, directory), destination, {
            // Finder leaves one in any folder a person opened in a checkout.
            filter: (path) => basename(path) !== '.DS_Store',
            recursive: true,
          })
          files += (
            await readdir(destination, {
              recursive: true,
              withFileTypes: true,
            })
          ).filter((entry) => entry.isFile()).length
        }

        installed.push({
          agent,
          files,
          skill,
          target,
        })
      }
    }
  } catch (error) {
    task.error('Failed to install skills')
    throw error
  }

  task.stop('Skills installed')

  note(
    installed
      .map((item) => {
        const folder = basename(item.target)
        const where = AGENT_DIRECTORY[item.agent]

        return `${folder}  →  ${where}  (${item.files} files)`
      })
      .join('\n'),
    'Skills installed',
  )

  if (options.closing !== false) {
    outro('Coding agents pick them up automatically.')
  }

  return installed
}
