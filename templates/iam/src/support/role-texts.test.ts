// turystack:file-if content_inputs
import { currentLocale } from '@turystack/nestjs-database'
import { describe, expect, it } from 'vitest'

import {
  CONTENT_LOCALES,
  CONTENT_REFERENCE_LOCALE,
  type ContentTexts,
} from '__SCOPE__/database'

import {
  changedRoleTexts,
  curatedRoleTexts,
  readRoleTexts,
  referenceOfRoleTexts,
} from '@/support/role-texts.js'

function textsOf(text: string) {
  return Object.fromEntries(
    CONTENT_LOCALES.map((locale) => [
      locale,
      `${text} ${locale}`,
    ]),
  ) as ContentTexts
}

const TEXTS = {
  description: textsOf('Atende os clientes'),
  name: textsOf('Suporte'),
}

const OTHER_LOCALE = CONTENT_LOCALES.find(
  (locale) => locale !== CONTENT_REFERENCE_LOCALE,
) as (typeof CONTENT_LOCALES)[number]

describe('the words of a role in every language', () => {
  it('keeps the product’s base language as the reference', () => {
    expect(referenceOfRoleTexts(TEXTS)).toEqual({
      description: `Atende os clientes ${CONTENT_REFERENCE_LOCALE}`,
      name: `Suporte ${CONTENT_REFERENCE_LOCALE}`,
    })
    expect(
      referenceOfRoleTexts({
        ...TEXTS,
        description: null,
      }).description,
    ).toBeNull()
  })

  it('writes every language at once, and no description when there is none', () => {
    expect(curatedRoleTexts(TEXTS)).toEqual({
      description: {
        sourceLocale: CONTENT_REFERENCE_LOCALE,
        texts: TEXTS.description,
      },
      name: {
        sourceLocale: CONTENT_REFERENCE_LOCALE,
        texts: TEXTS.name,
      },
    })
    expect(
      curatedRoleTexts({
        ...TEXTS,
        description: null,
      }),
    ).not.toHaveProperty('description')
  })

  it('reads the row once in each language', async () => {
    await expect(
      readRoleTexts(async () => ({
        description: `Atende os clientes ${currentLocale()}`,
        name: `Suporte ${currentLocale()}`,
      })),
    ).resolves.toEqual(TEXTS)
    await expect(
      readRoleTexts(async () => ({
        description: null,
        name: `Suporte ${currentLocale()}`,
      })),
    ).resolves.toEqual({
      ...TEXTS,
      description: null,
    })
  })

  it('says only the languages an edit changed', () => {
    expect(changedRoleTexts(TEXTS, TEXTS)).toEqual({})
    expect(
      changedRoleTexts(TEXTS, {
        ...TEXTS,
        name: {
          ...TEXTS.name,
          [OTHER_LOCALE]: 'Help desk',
        },
      }),
    ).toEqual({
      name: {
        after: {
          [OTHER_LOCALE]: 'Help desk',
        },
        before: {
          [OTHER_LOCALE]: `Suporte ${OTHER_LOCALE}`,
        },
      },
    })
    expect(
      changedRoleTexts(TEXTS, {
        ...TEXTS,
        description: null,
      }),
    ).toEqual({
      description: {
        after: null,
        before: TEXTS.description,
      },
    })
  })
})
