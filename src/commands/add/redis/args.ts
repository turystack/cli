import { REDIS_CONSUMERS, type RedisConsumer } from './redis-template.js'
import type { ParsedAddRedisOptions } from './types.js'

/** The flags that take the next argument as their value. */
const VALUED = new Set([
  '--for',
  '--local-root',
])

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

function isConsumer(value: string): value is RedisConsumer {
  return (REDIS_CONSUMERS as readonly string[]).includes(value)
}

/**
 * `turystack add redis [--for cache,lock,idempotency,rate-limit] [--skip-install]`: no
 * name — there is one Redis per repository — so no prompt either; `--yes` is
 * accepted and changes nothing.
 */
export function parseAddRedisArgs(args: string[]): ParsedAddRedisOptions {
  for (let index = 2; index < args.length; index += 1) {
    const argument = args[index] ?? ''

    if (VALUED.has(argument)) {
      index += 1
      continue
    }

    if (!argument.startsWith('--')) {
      throw new Error(
        `turystack add redis takes no name (got "${argument}"): the repository has one Redis`,
      )
    }
  }

  const asked = (readValue(args, '--for') ?? '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean)
  const unknown = asked.filter((entry) => !isConsumer(entry))

  if (unknown.length > 0) {
    throw new Error(
      `--for takes ${REDIS_CONSUMERS.join(', ')} (got ${unknown.map((entry) => `"${entry}"`).join(', ')})`,
    )
  }

  return {
    consumers: asked.filter(isConsumer),
    install: !args.includes('--skip-install'),
    localRoot: readValue(args, '--local-root'),
  }
}
