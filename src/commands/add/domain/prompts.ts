import { cancel, confirm, intro, isCancel, note, text } from '@clack/prompts'

import { invalidIdPrefix } from '../../../workspace/id-prefix.js'
import { isKebabCase } from '../../../workspace/names.js'
import { isReservedNamespace } from '../../create/templates/i18n.js'
import { domainPrefix } from './add-domain.js'
import { invalidDomainCode, resolveDomainCode } from './domain-code.js'
import type { AddDomainOptions, ParsedAddDomainOptions } from './types.js'

export class AddDomainPromptCancelledError extends Error {
  constructor() {
    super('Operation cancelled')
    this.name = 'AddDomainPromptCancelledError'
  }
}

function unwrapPrompt<T>(value: T | symbol): T {
  const cancelled = isCancel(value)

  if (cancelled) {
    cancel('Domain creation cancelled.')
    throw new AddDomainPromptCancelledError()
  }

  return value
}

function validateDomainName(value: string | undefined): string | undefined {
  if (!value) {
    return 'Enter a domain name.'
  }

  const kebabCase = isKebabCase(value)

  if (!kebabCase) {
    return 'Use kebab-case, starting with a lowercase letter.'
  }

  const reserved = isReservedNamespace(value)

  if (reserved) {
    return `"${value}" is reserved: it names a namespace the CLI writes into every web app or the error codes of a Turystack library.`
  }

  return undefined
}

function validateEntityName(value: string | undefined): string | undefined {
  if (!value) {
    return 'Enter the first entity of the domain.'
  }

  const kebabCase = isKebabCase(value)

  if (!kebabCase) {
    return 'Use kebab-case, starting with a lowercase letter.'
  }

  return undefined
}

function validateIdPrefix(value: string | undefined): string | undefined {
  if (!value) {
    return "Enter the id prefix of the entity's table."
  }

  return invalidIdPrefix(value)
}

/**
 * The code `--yes` writes for the domain: `--code`, or the prefix lowercased
 * when it is three letters. A prefix that names no code needs `--code`.
 */
function codeWithoutPrompt(
  parsed: ParsedAddDomainOptions,
  name: string,
): string {
  const prefix = parsed.prefix ?? domainPrefix(name)
  const code = resolveDomainCode(prefix, parsed.code)

  if (code === undefined) {
    throw new Error(
      `--yes requires --code <abc> here: the rule id prefix ${prefix} is not three letters, so it names no domain code (turystack.domainCodes in the root package.json — three lowercase letters, not eml or trl)`,
    )
  }

  const invalid = invalidDomainCode(code)

  if (invalid) {
    throw new Error(invalid)
  }

  return code
}

export async function completeAddDomainOptions(
  parsed: ParsedAddDomainOptions,
  scope: string,
): Promise<Omit<AddDomainOptions, 'workingDirectory'>> {
  if (parsed.yes) {
    if (!parsed.name) {
      throw new Error('--yes requires a domain name')
    }

    const invalid = validateDomainName(parsed.name)

    if (invalid) {
      throw new Error(invalid)
    }

    // The first aggregate is never the domain's name by default: `billing`
    // holds subscriptions and invoices, not a `billing.billing` table.
    if (!parsed.entity) {
      throw new Error(
        '--yes requires --entity <name>: the first aggregate of the domain, under src/entities/<name>/',
      )
    }

    const invalidEntity = validateEntityName(parsed.entity)

    if (invalidEntity) {
      throw new Error(`--entity ${parsed.entity}: ${invalidEntity}`)
    }

    if (!parsed.idPrefix) {
      throw new Error(
        `--yes requires --id-prefix <abc>: the id prefix of the ${parsed.entity} table, two to four lowercase letters (schema.id('<abc>'), ids <abc>_…)`,
      )
    }

    const invalidPrefix = invalidIdPrefix(parsed.idPrefix)

    if (invalidPrefix) {
      throw new Error(`--id-prefix ${parsed.idPrefix}: ${invalidPrefix}`)
    }

    return {
      code: codeWithoutPrompt(parsed, parsed.name),
      entity: parsed.entity,
      idPrefix: parsed.idPrefix,
      install: parsed.install,
      localRoot: parsed.localRoot,
      name: parsed.name,
      prefix: parsed.prefix,
    }
  }

  intro('Add a domain')

  const name =
    parsed.name ??
    unwrapPrompt(
      await text({
        message: 'Domain name',
        placeholder: 'order',
        validate: validateDomainName,
      }),
    )
  const invalid = validateDomainName(name)

  if (invalid) {
    throw new Error(invalid)
  }

  const entity =
    parsed.entity ??
    unwrapPrompt(
      await text({
        message: 'First entity of the domain (its aggregate, not the domain)',
        placeholder: 'subscription',
        validate: validateEntityName,
      }),
    )
  const invalidEntity = validateEntityName(entity)

  if (invalidEntity) {
    throw new Error(`--entity ${entity}: ${invalidEntity}`)
  }

  const idPrefix =
    parsed.idPrefix ??
    unwrapPrompt(
      await text({
        message: `Id prefix of the ${entity} table — two to four lowercase letters, its ids read <prefix>_…`,
        validate: validateIdPrefix,
      }),
    )
  const invalidPrefix = invalidIdPrefix(idPrefix)

  if (invalidPrefix) {
    throw new Error(`--id-prefix ${idPrefix}: ${invalidPrefix}`)
  }

  const prefix = parsed.prefix ?? domainPrefix(name)
  const derived = resolveDomainCode(prefix, parsed.code)
  const code =
    derived ??
    unwrapPrompt(
      await text({
        message: `Domain code — three lowercase letters (the prefix ${prefix} is not three letters)`,
        placeholder: name.replace(/[^a-z]/g, '').slice(0, 3),
        validate: (value) =>
          value ? invalidDomainCode(value) : 'Enter the domain code.',
      }),
    )
  const invalidCode = invalidDomainCode(code)

  if (invalidCode) {
    throw new Error(invalidCode)
  }

  note(
    [
      `Package    ${scope}/${name}`,
      `Location   domains/${name}`,
      `Entity     src/entities/${entity}/`,
      `Id         ${idPrefix}_… — schema.id('${idPrefix}') in packages/database`,
      `Code       ${code} — turystack.domainCodes in the root package.json`,
      `Install    ${parsed.install ? 'pnpm install' : 'skipped'}`,
    ].join('\n'),
    'Domain summary',
  )

  const confirmed = unwrapPrompt(
    await confirm({
      active: 'Create',
      inactive: 'Cancel',
      initialValue: true,
      message: 'Create this domain?',
    }),
  )

  if (!confirmed) {
    cancel('Domain creation cancelled.')
    throw new AddDomainPromptCancelledError()
  }

  return {
    code,
    entity,
    idPrefix,
    install: parsed.install,
    localRoot: parsed.localRoot,
    name,
    prefix: parsed.prefix,
  }
}
