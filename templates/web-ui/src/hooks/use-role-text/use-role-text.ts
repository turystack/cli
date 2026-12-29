// turystack:file-if !localized_content
import { useTranslations } from 'use-intl'

import { SearchSchema, type SearchMode } from '@turystack/query-dsl'

import type {
  DescribedRole,
  NamedRole,
  ShippedRoleKey,
} from '@/hooks/use-role-text/use-role-text.types.js'
import { SHIPPED_ROLE_KEYS } from '@/support/shipped-roles/shipped-roles.constants.js'

const NAME_SEARCH = SearchSchema({
  fields: [
    'name',
  ],
})

function isShippedRoleKey(key: string): key is ShippedRoleKey {
  return SHIPPED_ROLE_KEYS.some((shipped) => shipped === key)
}

function folded(text: string): string {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
}

function matches(name: string, term: string, mode: SearchMode): boolean {
  if (mode === 'exact') {
    return name === term
  }

  return mode === 'starts_with' ? name.startsWith(term) : name.includes(term)
}

/**
 * A role's name and description in the reader's language. The roles the
 * product ships are stored once, in English, so their words come from
 * `iam.shippedRoles.<key>` of the app's catalogue; a role somebody
 * wrote is shown as it was written. The key decides: nobody may
 * write a role under a shipped role's key.
 *
 * `shippedKeysMatching` reads a list's `search` the way the API does
 * (`ana`, `ana*`, `=ana`) against those same words, ignoring case and
 * accents: the keys it answers go to the list as `search_key`, so a shipped
 * role is found by what the reader typed, not by its stored English name.
 */
export function useRoleText() {
  const t = useTranslations('iam.shippedRoles')

  function nameOf(role: NamedRole): string {
    const shipped = isShippedRoleKey(role.key)

    return shipped ? t(`${role.key}.name`) : role.name
  }

  function descriptionOf(role: DescribedRole): string | null {
    const shipped = isShippedRoleKey(role.key)

    return shipped ? t(`${role.key}.description`) : role.description
  }

  function shippedKeysMatching(search: string | undefined): ShippedRoleKey[] {
    const parsed = NAME_SEARCH.safeParse({
      search,
    })

    if (!parsed.success || !parsed.data) {
      return []
    }

    const { mode } = parsed.data
    const term = folded(parsed.data.term)

    return SHIPPED_ROLE_KEYS.filter((key) =>
      matches(folded(t(`${key}.name`)), term, mode),
    )
  }

  return {
    descriptionOf,
    nameOf,
    shippedKeysMatching,
  }
}
