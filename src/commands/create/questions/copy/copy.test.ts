import { describe, expect, it } from 'vitest'

import {
  LOCALE_NAMES,
  SUPPORTED_LOCALES,
} from '../../../../workspace/locales.js'
import { QUESTIONS } from '../catalog.js'
import { copyOf } from './index.js'

const PLACEHOLDER = /\{\w+\}/gu

const LOCALE_QUESTIONS = [
  'base_locale',
  'conversation_locale',
  'locales',
]

function textsOf(value: unknown): string[] {
  if (typeof value === 'string') {
    return [
      value,
    ]
  }

  return Object.values(value as object).flatMap(textsOf)
}

function shapeOf(value: unknown): unknown {
  if (typeof value === 'string') {
    return (value.match(PLACEHOLDER) ?? []).sort()
  }

  return Object.fromEntries(
    Object.entries(value as object).map(([key, entry]) => [
      key,
      shapeOf(entry),
    ]),
  )
}

describe.each(SUPPORTED_LOCALES)('the questions in %s', (locale) => {
  const copy = copyOf(locale)

  it('say everything Portuguese says, with the same placeholders', () => {
    expect(shapeOf(copy)).toEqual(shapeOf(copyOf('pt-br')))
  })

  it('leave no text empty', () => {
    expect(textsOf(copy).filter((text) => text.trim() === '')).toEqual([])
  })

  it('name every option, and ask for every typed value', () => {
    for (const { id, options, typed } of QUESTIONS) {
      const named = LOCALE_QUESTIONS.includes(id)
        ? LOCALE_NAMES
        : (copy.questions[id].options ?? {})

      for (const option of options ?? []) {
        expect(named, `${id} ${option}`).toHaveProperty([
          option,
        ])
      }

      expect(Boolean(copy.questions[id].typed), id).toBe(typed === true)
    }
  })
})
