import { existsSync, readFileSync } from 'node:fs'

export type RetiredEntry = {
  id?: string
  replacedBy?: string[]
}

export type RetiredId = {
  /** A página do substituto vivo; sem ele, o id não leva a lugar nenhum. */
  href?: string
  retired: true
}

/**
 * Os ids retirados, do registro `ids-retired.json`: saíram das páginas e só o
 * gate e o board os leem. Sem o arquivo, nenhum.
 */
export function retiredEntries(file: string): RetiredEntry[] {
  const registryExists = existsSync(file)
  if (!registryExists) {
    return []
  }
  const parsed = JSON.parse(readFileSync(file, 'utf8')) as {
    ids?: RetiredEntry[]
  }
  return Array.isArray(parsed.ids) ? parsed.ids : []
}

/**
 * Cada id retirado com a página do substituto vivo, seguindo a cadeia quando
 * o substituto também foi retirado. Um id que uma página ainda declara está
 * vivo, e fica de fora.
 */
export function resolveRetiredIds(
  entries: readonly RetiredEntry[],
  hrefOf: (id: string) => string | undefined,
): Map<string, RetiredId> {
  const replacements = new Map<string, string[]>()

  for (const { id, replacedBy } of entries) {
    if (typeof id === 'string') {
      replacements.set(id, replacedBy ?? [])
    }
  }

  const liveHref = (id: string, seen: Set<string>): string | undefined => {
    const href = hrefOf(id)
    if (href) {
      return href
    }
    if (seen.has(id)) {
      return undefined
    }
    seen.add(id)
    for (const next of replacements.get(id) ?? []) {
      const found = liveHref(next, seen)
      if (found) {
        return found
      }
    }
    return undefined
  }

  const resolved = new Map<string, RetiredId>()

  for (const id of replacements.keys()) {
    const live = hrefOf(id) !== undefined
    if (live) {
      continue
    }
    resolved.set(id, {
      href: liveHref(id, new Set()),
      retired: true,
    })
  }

  return resolved
}
