import type { Feature, Features } from '../questions/features.js'
import type { Copy, CopyTree } from './i18n.js'

/** Kept out of the tree's own keys: who walks the whole copy reads every word. */
const CONDITION = Symbol('the feature these words depend on')

type Condition = {
  holds: (features: Features) => boolean
  /** What a project the condition leaves out reads there; nothing, when absent. */
  otherwise: (features: Features) => Copy | undefined
}

type Conditional = {
  [CONDITION]?: Condition
}

/** Words only the projects the condition holds for read; it adds to the one they carry. */
export function wordsWhen<Words extends Copy | CopyTree>(
  holds: Condition['holds'],
  words: Words,
  otherwise?: Copy,
): Words {
  const carried = (words as Conditional)[CONDITION]
  const condition: Condition = {
    holds: (features) => holds(features) && (carried?.holds(features) ?? true),
    otherwise: (features) =>
      holds(features) ? carried?.otherwise(features) : otherwise,
  }

  return Object.assign(
    {
      ...words,
    },
    {
      [CONDITION]: condition,
    },
  )
}

/** Words only a project with the feature reads, or reads another way without it. */
export function wordsWith<Words extends Copy | CopyTree>(
  feature: Feature,
  words: Words,
  otherwise?: Copy,
): Words {
  return wordsWhen((features) => features.has(feature), words, otherwise)
}

/** Words only a project without the feature reads. */
export function wordsWithout<Words extends Copy | CopyTree>(
  feature: Feature,
  words: Words,
): Words {
  return wordsWhen((features) => !features.has(feature), words)
}

/** The contacts a project proves: by code to the address, to the WhatsApp, or to either. */
type ContactWords = Record<'both' | 'email' | 'phone', Copy>

const CONTACTS = Symbol('one version of these words for each proved contact')

/** Which contacts words are about: every one the project proves, unless told otherwise. */
type ContactFeatures = Record<'email' | 'phone', Feature>

const PROVED_CONTACTS: ContactFeatures = {
  email: 'email_proof',
  phone: 'phone_proof',
}

/** The contacts an invitation of this project may name. */
export const INVITED_CONTACTS: ContactFeatures = {
  email: 'invite_to_email',
  phone: 'invite_to_phone',
}

/** Words that name the contact a code goes to and an account is known by. */
export function contactWords(
  words: ContactWords,
  contacts: ContactFeatures = PROVED_CONTACTS,
): Copy {
  return Object.assign(
    {
      ...words.email,
    },
    {
      [CONTACTS]: {
        contacts,
        words,
      },
    },
  )
}

function contactWordsFor(words: Copy, features: Features): Copy {
  const versions = (
    words as {
      [CONTACTS]?: {
        contacts: ContactFeatures
        words: ContactWords
      }
    }
  )[CONTACTS]

  if (!versions || !features.has(versions.contacts.phone)) {
    return words
  }

  return features.has(versions.contacts.email)
    ? versions.words.both
    : versions.words.phone
}

function isCopy(words: Copy | CopyTree): words is Copy {
  return typeof words.en === 'string'
}

function wordsFor(
  words: Copy | CopyTree,
  features: Features,
): Copy | CopyTree | undefined {
  const condition = (words as Conditional)[CONDITION]

  if (condition?.holds(features) === false) {
    const otherwise = condition.otherwise(features)

    return otherwise && wordsFor(otherwise, features)
  }

  if (isCopy(words)) {
    return contactWordsFor(words, features)
  }

  const entries = Object.entries(words).flatMap(([key, value]) => {
    const kept = wordsFor(value, features)

    return kept === undefined
      ? []
      : [
          [
            key,
            kept,
          ] as const,
        ]
  })

  // A group that loses every word goes with them.
  return entries.length === 0 ? undefined : Object.fromEntries(entries)
}

/** The words a project with these features ships; every one, when none are given. */
export function copyFor(
  tree: CopyTree,
  features: Features | undefined,
): CopyTree {
  return features ? ((wordsFor(tree, features) ?? {}) as CopyTree) : tree
}
