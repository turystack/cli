import { cancel, confirm, intro, isCancel, note, text } from '@clack/prompts'

import { invalidIdPrefix } from '../../../workspace/id-prefix.js'
import { isKebabCase } from '../../../workspace/names.js'
import { indexName } from './search-index-template.js'
import type {
  AddSearchIndexOptions,
  ParsedAddSearchIndexOptions,
} from './types.js'

export class AddSearchIndexPromptCancelledError extends Error {
  constructor() {
    super('Operation cancelled')
    this.name = 'AddSearchIndexPromptCancelledError'
  }
}

function unwrapPrompt<T>(value: T | symbol): T {
  const cancelled = isCancel(value)

  if (cancelled) {
    cancel('Search index cancelled.')
    throw new AddSearchIndexPromptCancelledError()
  }

  return value
}

function validateDomain(value: string | undefined): string | undefined {
  if (!value) {
    return 'Enter the domain that owns the data.'
  }

  const kebabCase = isKebabCase(value)

  return kebabCase
    ? undefined
    : 'Use kebab-case, starting with a lowercase letter.'
}

function validateIndex(value: string | undefined): string | undefined {
  if (!value) {
    return 'Enter the index name — the table it searches.'
  }

  try {
    indexName(value)

    return undefined
  } catch (error) {
    return (error as Error).message
  }
}

/** `--id-prefix` is optional here: the table, when declared, carries it. */
function validateIdPrefix(value: string | undefined): string | undefined {
  if (value === undefined) {
    return undefined
  }

  const invalid = invalidIdPrefix(value)

  return invalid ? `--id-prefix ${value}: ${invalid}` : undefined
}

export async function completeAddSearchIndexOptions(
  parsed: ParsedAddSearchIndexOptions,
  scope: string,
): Promise<Omit<AddSearchIndexOptions, 'workingDirectory'>> {
  if (parsed.yes) {
    if (!(parsed.domain && parsed.name)) {
      throw new Error('--yes requires a domain and an index name')
    }

    const invalid =
      validateDomain(parsed.domain) ??
      validateIndex(parsed.name) ??
      validateIdPrefix(parsed.idPrefix)

    if (invalid) {
      throw new Error(invalid)
    }

    return {
      domain: parsed.domain,
      idPrefix: parsed.idPrefix,
      install: parsed.install,
      localRoot: parsed.localRoot,
      name: parsed.name,
    }
  }

  intro('Add a search index')

  const domain =
    parsed.domain ??
    unwrapPrompt(
      await text({
        message: 'Domain that owns the data',
        placeholder: 'catalog',
        validate: validateDomain,
      }),
    )
  const name =
    parsed.name ??
    unwrapPrompt(
      await text({
        message: 'Index name (the table it searches)',
        placeholder: 'product',
        validate: validateIndex,
      }),
    )
  const invalid =
    validateDomain(domain) ??
    validateIndex(name) ??
    validateIdPrefix(parsed.idPrefix)

  if (invalid) {
    throw new Error(invalid)
  }

  const index = indexName(name)

  note(
    [
      `Index      ${index}  ·  ${scope}/${domain}`,
      `Location   domains/${domain}/src/search/${index.replaceAll('_', '-')}.index.ts`,
      'Adapter    postgres, on DATABASE_URL',
      `Install    ${parsed.install ? 'pnpm install' : 'skipped'}`,
    ].join('\n'),
    'Search index summary',
  )

  const confirmed = unwrapPrompt(
    await confirm({
      active: 'Add',
      inactive: 'Cancel',
      initialValue: true,
      message: 'Add this index?',
    }),
  )

  if (!confirmed) {
    cancel('Search index cancelled.')
    throw new AddSearchIndexPromptCancelledError()
  }

  return {
    domain,
    idPrefix: parsed.idPrefix,
    install: parsed.install,
    localRoot: parsed.localRoot,
    name,
  }
}
