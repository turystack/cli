import type {
  AppAccess,
  AppPeople,
  AppPlatform,
} from '../../create/questions/types.js'
import type { ParsedAddAudienceOptions } from './types.js'

const PLATFORMS: readonly AppPlatform[] = [
  'web',
  'native',
  'both',
]
const ACCESSES: readonly AppAccess[] = [
  'private',
  'public',
]
const PEOPLE: readonly AppPeople[] = [
  'team',
  'customer',
  'platform',
]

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

function readChoice<Choice extends string>(
  args: string[],
  flag: string,
  choices: readonly Choice[],
): Choice | undefined {
  const value = readValue(args, flag)

  if (value === undefined) {
    return undefined
  }

  const choice = choices.find((candidate) => candidate === value)

  if (choice === undefined) {
    throw new Error(
      `${flag} takes ${choices.join(', ')}; "${value}" is none of them`,
    )
  }

  return choice
}

export function parseAddAudienceArgs(args: string[]): ParsedAddAudienceOptions {
  const positional = args[2]
  const isPositional = positional ? !positional.startsWith('--') : false
  const name = isPositional ? positional : undefined

  return {
    access: readChoice(args, '--access', ACCESSES),
    help: args.includes('--help'),
    install: !args.includes('--skip-install'),
    localRoot: readValue(args, '--local-root'),
    name,
    people: readChoice(args, '--people', PEOPLE),
    permissions: readValue(args, '--permissions'),
    platform: readChoice(args, '--platform', PLATFORMS),
    version: args.includes('--version'),
    yes: args.includes('--yes'),
  }
}
