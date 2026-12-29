import { describe, expect, it } from 'vitest'

import { completeAddDomainOptions } from './prompts.js'
import type { ParsedAddDomainOptions } from './types.js'

function parsed(
  overrides: Partial<ParsedAddDomainOptions>,
): ParsedAddDomainOptions {
  return {
    entity: 'subscription',
    help: false,
    idPrefix: 'sub',
    install: false,
    name: 'billing',
    version: false,
    yes: true,
    ...overrides,
  }
}

describe('completeAddDomainOptions with --yes', () => {
  it('requires --id-prefix, and derives none from the entity', async () => {
    await expect(
      completeAddDomainOptions(
        parsed({
          idPrefix: undefined,
        }),
        '@acme',
      ),
    ).rejects.toThrow('--yes requires --id-prefix <abc>')
    expect((await completeAddDomainOptions(parsed({}), '@acme')).idPrefix).toBe(
      'sub',
    )
  })

  it('refuses an id prefix that is not two to four lowercase letters, or one a library holds', async () => {
    for (const idPrefix of [
      's',
      'subsc',
      'Sub',
      'su1',
    ]) {
      await expect(
        completeAddDomainOptions(
          parsed({
            idPrefix,
          }),
          '@acme',
        ),
      ).rejects.toThrow('two to four lowercase letters')
    }
    await expect(
      completeAddDomainOptions(
        parsed({
          idPrefix: 'obx',
        }),
        '@acme',
      ),
    ).rejects.toThrow('reserved for outbox_event')
  })

  it('derives the code from the prefix the name gives, lowercased', async () => {
    expect((await completeAddDomainOptions(parsed({}), '@acme')).code).toBe(
      'bil',
    )
  })

  it('derives the code from a three-letter --prefix', async () => {
    expect(
      (
        await completeAddDomainOptions(
          parsed({
            name: 'data-transfer',
            prefix: 'DTR',
          }),
          '@acme',
        )
      ).code,
    ).toBe('dtr')
  })

  it('requires --code when the prefix is not three letters', async () => {
    await expect(
      completeAddDomainOptions(
        parsed({
          name: 'data-transfer',
        }),
        '@acme',
      ),
    ).rejects.toThrow('--yes requires --code <abc> here: the rule id prefix DT')
    expect(
      (
        await completeAddDomainOptions(
          parsed({
            code: 'dtr',
            name: 'data-transfer',
          }),
          '@acme',
        )
      ).code,
    ).toBe('dtr')
  })

  it('refuses a malformed or reserved --code, and one that disagrees with the prefix', async () => {
    await expect(
      completeAddDomainOptions(
        parsed({
          code: 'dt',
          name: 'data-transfer',
        }),
        '@acme',
      ),
    ).rejects.toThrow('three lowercase letters')
    await expect(
      completeAddDomainOptions(
        parsed({
          code: 'trl',
          name: 'data-transfer',
        }),
        '@acme',
      ),
    ).rejects.toThrow('reserved for the library consumer database-translation/')
    await expect(
      completeAddDomainOptions(
        parsed({
          code: 'bll',
        }),
        '@acme',
      ),
    ).rejects.toThrow('--code bll disagrees with the rule id prefix BIL')
  })
})
