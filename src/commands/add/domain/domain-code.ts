import { resolve } from 'node:path'

import { readJson, writeJson } from '../../../workspace/fs.js'

/**
 * A domain code: three lowercase letters, the domain's rule id prefix
 * lowercased (`BIL` → `bil`). It names the domain in every AWS name of its
 * workers handlers — `<stage>-<project>-<dom>-<handler>-<type>` — and
 * `gate:domain-codes` (`PRJ-17`) reads it from the root `package.json`.
 */
export const DOMAIN_CODE = /^[a-z]{3}$/

/**
 * The codes of the consumers a library ships into the workers app — the same
 * table as `LIBRARY_DOMAIN_CODES` of `gate:domain-codes` and of
 * `@turystack/nestjs-events`. No domain takes one.
 */
export const LIBRARY_DOMAIN_CODES: Readonly<Record<string, string>> = {
  'database-translation': 'trl',
  notifications: 'ntf',
}

type RootManifest = {
  turystack?: Record<string, unknown>
  [key: string]: unknown
}

/**
 * The code of a new domain: `--code` when given, else the rule id prefix
 * lowercased when it is three letters (`BIL` → `bil`). Undefined when neither
 * gives one — a prefix of two letters (`DT`), four (`ORDR`) or with a digit
 * names no code, so the person picks one.
 *
 * A `--code` that disagrees with a three-letter prefix is refused: the code is
 * the prefix lowercased, and two names for one domain drift apart.
 */
export function resolveDomainCode(
  prefix: string,
  code: string | undefined,
): string | undefined {
  const fromPrefix = /^[A-Z]{3}$/.test(prefix)
    ? prefix.toLowerCase()
    : undefined

  if (code === undefined) {
    return fromPrefix
  }

  if (fromPrefix !== undefined && code !== fromPrefix) {
    throw new Error(
      `--code ${code} disagrees with the rule id prefix ${prefix}: the domain code is the prefix lowercased (${fromPrefix}). Drop --code, or pass --prefix ${code.toUpperCase()} with it.`,
    )
  }

  return code
}

/** Why a code cannot be a domain's, before reading the repository, or undefined. */
export function invalidDomainCode(code: string): string | undefined {
  if (!DOMAIN_CODE.test(code)) {
    return `The domain code ${code}: three lowercase letters, the domain's rule id prefix lowercased (BIL → bil)`
  }

  const library = Object.entries(LIBRARY_DOMAIN_CODES).find(
    ([, taken]) => taken === code,
  )

  if (library) {
    return `The domain code ${code}: reserved for the library consumer ${library[0]}/ of the workers app (reserved: ${Object.values(LIBRARY_DOMAIN_CODES).join(', ')}) — pick another code`
  }

  return undefined
}

/**
 * Everything that keeps `code` from being written for `domain` in the root
 * `package.json` (`turystack.domainCodes`): a malformed or reserved code, a
 * map that is not one, another domain that already holds the code, or the
 * domain already declared with another code. Empty when it can be written.
 */
export async function checkDomainCode(
  root: string,
  domain: string,
  code: string,
): Promise<string[]> {
  const invalid = invalidDomainCode(code)

  if (invalid) {
    return [
      invalid,
    ]
  }

  const manifest = resolve(root, 'package.json')
  const declared = (await readJson<RootManifest>(manifest)).turystack
    ?.domainCodes

  if (declared === undefined) {
    return []
  }

  if (
    declared === null ||
    typeof declared !== 'object' ||
    Array.isArray(declared)
  ) {
    return [
      `${manifest}: turystack.domainCodes is not a map of each domain to its 3-letter code — fix it by hand`,
    ]
  }

  const codes = declared as Record<string, unknown>
  const problems: string[] = []
  const current = codes[domain]

  if (current !== undefined && current !== code) {
    problems.push(
      `${manifest}: turystack.domainCodes already gives ${domain} the code ${JSON.stringify(current)} — pass --code ${String(current)} (or its prefix), or change it there first`,
    )
  }

  const holder = Object.entries(codes).find(
    ([other, taken]) => other !== domain && taken === code,
  )

  if (holder) {
    problems.push(
      `The domain code ${code}: ${manifest} already gives it to the domain ${holder[0]} — a code names one domain, or two of them share every AWS name; pick another`,
    )
  }

  return problems
}

/**
 * Writes the domain's code into the root `package.json`, under
 * `turystack.domainCodes`, keeping the map sorted and every other key as it
 * was. Idempotent: a domain already declared with this code is left alone.
 */
export async function registerDomainCode(
  root: string,
  domain: string,
  code: string,
): Promise<void> {
  const path = resolve(root, 'package.json')
  const manifest = await readJson<RootManifest>(path)
  const turystack = manifest.turystack ?? {}
  const codes = (turystack.domainCodes ?? {}) as Record<string, string>

  if (codes[domain] === code) {
    return
  }

  await writeJson(path, {
    ...manifest,
    turystack: {
      ...turystack,
      domainCodes: Object.fromEntries(
        Object.entries({
          ...codes,
          [domain]: code,
        }).sort(([left], [right]) => left.localeCompare(right)),
      ),
    },
  })
}
