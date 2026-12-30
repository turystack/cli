import process from 'node:process'

/**
 * The Node a generated repository runs on. portless, which every app's `dev`
 * script runs through, needs Node 24: the root manifest's `engines` and
 * `.nvmrc` are written from this number, and `create` and every `add` refuse
 * below it.
 */
export const REQUIRED_NODE_MAJOR = 24

/**
 * The pnpm of a new repository, exact and the same in its `package.json`, its
 * image and its workflows: with a major, a run takes the version published a
 * minute before it.
 */
export const PNPM_VERSION = '10.34.10'

/** The commands that write a repository, and so the ones held to its Node. */
const WRITING_COMMANDS = new Set([
  'add',
  'create',
])

/** `v22.22.0` or `22.22.0` → 22; `undefined` when it is not a version. */
export function nodeMajor(version: string): number | undefined {
  const match = /^v?(\d+)\./u.exec(version.trim())

  return match?.[1] ? Number(match[1]) : undefined
}

/**
 * Refuses, before anything is written, a command that writes a repository on
 * a Node the repository cannot run on. pnpm only warns
 * (`WARN Unsupported engine`) and the first `pnpm dev` then fails inside
 * portless, far from the cause; this says the cause up front.
 *
 * `version` is `process.versions.node` unless a test hands one in.
 */
export function assertSupportedNode(
  command: string | undefined,
  version: string = process.versions.node,
): void {
  const writes = command ? WRITING_COMMANDS.has(command) : false

  if (!writes) {
    return
  }

  const major = nodeMajor(version)
  const supported = major === undefined ? false : major >= REQUIRED_NODE_MAJOR

  if (supported) {
    return
  }

  const found = /^\d/u.test(version) ? `v${version}` : version

  throw new Error(
    `turystack ${command} needs Node ${REQUIRED_NODE_MAJOR} or newer (found ${found}, required >=${REQUIRED_NODE_MAJOR}): the repository it writes runs every app through portless, which needs Node ${REQUIRED_NODE_MAJOR}. Nothing was written — switch Node (for example \`nvm use ${REQUIRED_NODE_MAJOR}\`) and run it again.`,
  )
}
