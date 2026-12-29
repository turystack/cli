import type { ParsedAddSearchIndexOptions } from './types.js'

/** The flags that take the next argument as their value. */
const VALUED = new Set([
  '--id-prefix',
  '--local-root',
])

function readValue(args: string[], flag: string): string | undefined {
  const index = args.indexOf(flag)

  if (index === -1) {
    const inline = args.find((argument) => argument.startsWith(`${flag}=`))

    const inlineValue = inline?.slice(flag.length + 1)

    return inlineValue || undefined
  }

  const value = args[index + 1]

  const missingValue = value ? value.startsWith('--') : true

  if (missingValue) {
    throw new Error(`${flag} requires a value`)
  }

  return value
}

/**
 * `turystack add search-index <domain> <name> [options]`: two positionals, so
 * a flag's value (`--local-root /src`) must not be read as one of them.
 */
export function parseAddSearchIndexArgs(
  args: string[],
): ParsedAddSearchIndexOptions {
  const positionals: string[] = []

  for (let index = 2; index < args.length; index += 1) {
    const argument = args[index] ?? ''

    const takesValue = VALUED.has(argument)

    if (takesValue) {
      index += 1
      continue
    }

    const isFlag = argument.startsWith('--')

    if (!isFlag) {
      positionals.push(argument)
    }
  }

  return {
    domain: positionals[0],
    help: args.includes('--help'),
    idPrefix: readValue(args, '--id-prefix'),
    install: !args.includes('--skip-install'),
    localRoot: readValue(args, '--local-root'),
    name: positionals[1],
    version: args.includes('--version'),
    yes: args.includes('--yes'),
  }
}
