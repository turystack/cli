import { describe, expect, it } from 'vitest'

import type { Features } from '../questions/features.js'
import type { Copy } from './i18n.js'
import { copyFor, wordsWith, wordsWithout } from './web-copy-conditions.js'

function said(text: string): Copy {
  return {
    de: text,
    en: text,
    es: text,
    fr: text,
    it: text,
    'pt-br': text,
  }
}

const WITH: Features = new Set([
  'workspaces',
])
const WITHOUT: Features = new Set()

/** The words as a project reads them: the tree without its conditions. */
function read(features: Features) {
  return JSON.parse(JSON.stringify(copyFor(TREE, features)))
}

const TREE = {
  always: said('always'),
  group: {
    only: wordsWith('workspaces', said('only')),
  },
  sentence: wordsWith('workspaces', said('long'), said('short')),
  whole: wordsWith('workspaces', {
    title: said('title'),
  }),
}

describe('the words that depend on a feature', () => {
  it('are all there with it, as they were written', () => {
    expect(read(WITH)).toEqual({
      always: said('always'),
      group: {
        only: said('only'),
      },
      sentence: said('long'),
      whole: {
        title: said('title'),
      },
    })
  })

  it('go, or read the other way, without it — and so does a group left with none', () => {
    expect(read(WITHOUT)).toEqual({
      always: said('always'),
      sentence: said('short'),
    })
  })

  it('are there only without it, when they are the other project’s', () => {
    const tree = {
      always: said('always'),
      people: wordsWithout('workspaces', said('people')),
    }

    expect(JSON.parse(JSON.stringify(copyFor(tree, WITHOUT)))).toEqual({
      always: said('always'),
      people: said('people'),
    })
    expect(JSON.parse(JSON.stringify(copyFor(tree, WITH)))).toEqual({
      always: said('always'),
    })
  })

  it('are all read by who names no feature, with no key of their own for the condition', () => {
    expect(copyFor(TREE, undefined)).toBe(TREE)
    expect(Object.keys(TREE.sentence)).toEqual(Object.keys(said('')))
  })
})
