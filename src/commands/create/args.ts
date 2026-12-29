import {
  isSupportedLocale,
  normalizeLocale,
  parseLocales,
  SUPPORTED_LOCALES,
  type SupportedLocale,
} from '../../workspace/locales.js'
import type { Answers } from './questions/types.js'
import type { ParsedCreateOptions } from './types.js'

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

function readLanguage(args: string[]): SupportedLocale | undefined {
  const value = readValue(args, '--language')

  if (value === undefined) {
    return undefined
  }

  const language = normalizeLocale(value)

  if (!isSupportedLocale(language)) {
    throw new Error(
      `--language takes one of ${SUPPORTED_LOCALES.join(', ')}, not "${value}".`,
    )
  }

  return language
}

/** `--locales pt-br,en` answers two questions: which ones, and which is the base — the first. */
function readLocales(args: string[]): Partial<Answers> {
  const value = readValue(args, '--locales')

  if (value === undefined) {
    return {}
  }

  const locales = parseLocales(value)

  return {
    ...(locales.length > 1
      ? {
          base_locale: locales[0],
        }
      : {}),
    locales,
  }
}

function readWhatsApp(args: string[]): Partial<Answers> {
  const asked = args.includes('--whatsapp')
  const declined = args.includes('--no-whatsapp')

  if (asked && declined) {
    throw new Error('--whatsapp and --no-whatsapp cannot both be given')
  }

  if (asked) {
    return {
      phone_code: 'before',
    }
  }

  return declined
    ? {
        phone_code: 'none',
      }
    : {}
}

export function parseCreateArgs(args: string[]): ParsedCreateOptions {
  const positional = args[1]
  const isPositional = positional ? !positional.startsWith('--') : false
  const language = readLanguage(args)

  return {
    answersFile: readValue(args, '--answers'),
    given: {
      ...(language
        ? {
            conversation_locale: language,
          }
        : {}),
      ...(isPositional
        ? {
            name: positional,
          }
        : {}),
      ...readLocales(args),
      ...readWhatsApp(args),
      ...(args.includes('--no-skills')
        ? {
            skills: [],
          }
        : {}),
      ...(args.includes('--skip-install')
        ? {
            install: 'no' as const,
          }
        : {}),
    },
    localRoot: readValue(args, '--local-root'),
    yes: args.includes('--yes'),
  }
}
