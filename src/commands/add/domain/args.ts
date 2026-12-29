import type { ParsedAddDomainOptions } from './types.js'

function readValue(args: string[], flag: string): string | undefined {
  const index = args.indexOf(flag)

  if (index === -1) {
    return undefined
  }

  const value = args[index + 1]

  const missingValue = value ? value.startsWith('--') : true

  if (missingValue) {
    throw new Error(`${flag} requires a value`)
  }

  return value
}

export function parseAddDomainArgs(args: string[]): ParsedAddDomainOptions {
  const positional = args[2]
  const isPositional = positional ? !positional.startsWith('--') : false
  const name = isPositional ? positional : undefined

  return {
    code: readValue(args, '--code'),
    entity: readValue(args, '--entity'),
    help: args.includes('--help'),
    idPrefix: readValue(args, '--id-prefix'),
    install: !args.includes('--skip-install'),
    localRoot: readValue(args, '--local-root'),
    name,
    prefix: readValue(args, '--prefix'),
    version: args.includes('--version'),
    yes: args.includes('--yes'),
  }
}
