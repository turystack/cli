import { readdir, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

import { exists } from '../../../workspace/fs.js'
import { camelCase, pascalCase } from '../../../workspace/names.js'

/** An operation a domain publishes, as a flow injects it. */
export type DomainOperation = {
  className: string
  domain: string
  /** The injected field: the class's name in lower camel case. */
  field: string
  /** `Get`, `Find` or `List`: it writes nothing. */
  reads: boolean
  /** Whether `execute` receives `options` — the reader and the lock. */
  takesOptions: boolean
}

const KINDS = [
  {
    folder: 'use-cases',
    suffix: 'use-case',
  },
  {
    folder: 'orchestrators',
    suffix: 'orchestrator',
  },
] as const

const READ_VERB = /^(?:find|get|list)-/u

async function folders(path: string): Promise<string[]> {
  const found = await exists(path)

  if (!found) {
    return []
  }

  const entries = await readdir(path, {
    withFileTypes: true,
  })

  return entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()
}

type Located = {
  name: string
  path: string
  suffix: string
}

async function operationsOf(root: string, domain: string): Promise<Located[]> {
  const located: Located[] = []

  for (const kind of KINDS) {
    const tree = resolve(root, 'domains', domain, 'src', kind.folder)

    for (const context of await folders(tree)) {
      for (const name of await folders(resolve(tree, context))) {
        located.push({
          name,
          path: resolve(tree, context, name, `${name}.${kind.suffix}.ts`),
          suffix: kind.suffix,
        })
      }
    }
  }

  return located
}

/** `execute(input, options)`: the parameters, up to the first closing parenthesis. */
const EXECUTE = /\bexecute\s*\(([^)]*)\)/u

/**
 * The operations `--calls` names, read from the domains' own files, or why
 * each one cannot be called: the domain or the operation is not there, or the
 * domain's barrel does not publish it.
 */
export async function resolveOperations(
  root: string,
  calls: readonly string[],
): Promise<{
  operations: DomainOperation[]
  problems: string[]
}> {
  const operations: DomainOperation[] = []
  const problems: string[] = []

  for (const call of calls) {
    const [domain = '', name = ''] = call.split('/')
    const barrel = resolve(root, 'domains', domain, 'src/index.ts')
    const domainExists =
      domain !== '' && !domain.startsWith('~') && (await exists(barrel))

    if (!domainExists) {
      problems.push(`--calls ${call}: domains/${domain} is not a domain`)
      continue
    }

    const available = await operationsOf(root, domain)
    const located = available.find((operation) => operation.name === name)

    if (!located) {
      problems.push(
        available.length === 0
          ? `--calls ${call}: domains/${domain} has no use-case yet — write the operation first`
          : `--calls ${call}: domains/${domain} has no operation ${name || '(empty)'} — it has ${available.map((operation) => operation.name).join(', ')}`,
      )
      continue
    }

    const className = pascalCase(`${name}-${located.suffix}`)
    const published = new RegExp(`\\b${className}\\b`, 'u').test(
      await readFile(barrel, 'utf8'),
    )

    if (!published) {
      problems.push(
        `--calls ${call}: domains/${domain}/src/index.ts does not export ${className}`,
      )
      continue
    }

    const [, parameters = ''] =
      EXECUTE.exec(await readFile(located.path, 'utf8')) ?? []

    operations.push({
      className,
      domain,
      field: camelCase(`${name}-${located.suffix}`),
      reads: READ_VERB.test(name),
      takesOptions: /\boptions\b/u.test(parameters),
    })
  }

  return {
    operations,
    problems,
  }
}
