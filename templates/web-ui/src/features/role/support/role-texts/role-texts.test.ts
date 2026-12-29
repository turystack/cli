// turystack:file-if content_inputs
import { describe, expect, it } from 'vitest'

import {
  applicationBaseLocale,
  applicationLocales,
} from '@/support/application-locales/application-locales.constants.js'

import {
  everyLanguage,
  roleTextsDraftOf,
  roleTextsIssuesOf,
  roleTextsOf,
} from '@/features/role/support/role-texts/role-texts.js'

describe('the words of a role while a form is open', () => {
  it('opens blank in every language, or on what the role has', () => {
    expect(roleTextsDraftOf()).toEqual({
      description: everyLanguage(''),
      name: everyLanguage(''),
    })
    expect(
      roleTextsDraftOf({
        description: null,
        name: everyLanguage('Support'),
      }),
    ).toEqual({
      description: everyLanguage(''),
      name: everyLanguage('Support'),
    })
  })

  it('sends them trimmed, and no description when every language is blank', () => {
    expect(
      roleTextsOf({
        description: everyLanguage('  '),
        name: everyLanguage(' Support '),
      }),
    ).toEqual({
      description: null,
      name: everyLanguage('Support'),
    })
  })

  it('asks for the name in every language', () => {
    expect(roleTextsIssuesOf(roleTextsDraftOf())).toEqual(
      applicationLocales.map((locale) => ({
        field: 'name',
        locale,
        reason: 'missing',
      })),
    )
  })

  it('asks for the description in every language once it is written in one', () => {
    const issues = roleTextsIssuesOf({
      description: {
        ...everyLanguage(''),
        [applicationBaseLocale]: 'Answers customers.',
      },
      name: everyLanguage('Support'),
    })

    expect(issues).toEqual(
      applicationLocales
        .filter((locale) => locale !== applicationBaseLocale)
        .map((locale) => ({
          field: 'description',
          locale,
          reason: 'missing',
        })),
    )
  })

  it('refuses what is longer than the API takes', () => {
    const reasons = roleTextsIssuesOf({
      description: everyLanguage('a'.repeat(281)),
      name: everyLanguage('a'.repeat(81)),
    }).map((issue) => issue.reason)

    expect(new Set(reasons)).toEqual(
      new Set([
        'too_long',
      ]),
    )
    expect(reasons).toHaveLength(applicationLocales.length * 2)
  })
})
