import type { ParsedAddFlowOptions } from './types.js'

/** The flags that take the next argument as their value. */
const VALUED = new Set([
  '--calls',
  '--local-root',
])

const USAGE =
  'turystack add flow <context>/<operation> --calls <domain>/<operation>,<domain>/<operation>'

function readValue(args: string[], flag: string): string | undefined {
  const index = args.indexOf(flag)

  if (index === -1) {
    const inline = args.find((argument) => argument.startsWith(`${flag}=`))

    return inline?.slice(flag.length + 1) || undefined
  }

  const value = args[index + 1]
  const missingValue = value ? value.startsWith('--') : true

  if (missingValue) {
    throw new Error(`${flag} requires a value`)
  }

  return value
}

function positionalsOf(args: string[]): string[] {
  const positionals: string[] = []

  for (let index = 2; index < args.length; index += 1) {
    const argument = args[index] ?? ''

    if (VALUED.has(argument)) {
      index += 1
      continue
    }

    if (!argument.startsWith('--')) {
      positionals.push(argument)
    }
  }

  return positionals
}

/**
 * `turystack add flow <context>/<operation> --calls <list>`: nothing here has
 * a default to offer, so there is no prompt; `--yes` is accepted and changes
 * nothing.
 */
export function parseAddFlowArgs(args: string[]): ParsedAddFlowOptions {
  const [name = '', ...extra] = positionalsOf(args)
  const [context = '', operation = '', ...rest] = name.split('/')
  const malformed =
    context === '' || operation === '' || rest.length > 0 || extra.length > 0

  if (malformed) {
    throw new Error(`Usage: ${USAGE}`)
  }

  return {
    calls: (readValue(args, '--calls') ?? '')
      .split(',')
      .map((entry) => entry.trim())
      .filter(Boolean),
    context,
    install: !args.includes('--skip-install'),
    localRoot: readValue(args, '--local-root'),
    operation,
  }
}
