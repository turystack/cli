import { SearchIcon } from '@turystack/react-icons'
import { FilterBar, Flex, Input } from '@turystack/react-ui'

import { searchTermOf } from '@/support/list-search/list-search.js'
import type { ApplicationListToolbarProps } from '@/ui/application-list-toolbar/application-list-toolbar.types.js'

const SEARCH_ICON = <SearchIcon size={16} />

/**
 * The tools above every list (ux-pattern 03-list, owner decision 2026-11-28):
 * the search, always open, whose placeholder says what it searches ("Search
 * by name or email"); under it, the list's filters as chips, always some —
 * never an empty row. The term is written into the address as typed, after a
 * pause; clearing the filters keeps the term.
 */
export function ApplicationListToolbar({
  children,
  onClear,
  onTermChange,
  searchLabel,
  searchPlaceholder,
  term,
}: ApplicationListToolbarProps) {
  function handleTerm(next: string | null) {
    onTermChange(searchTermOf(next))
  }

  return (
    <Flex
      align="stretch"
      direction="column"
      gap="sm"
    >
      <Input
        ariaLabel={searchLabel}
        debounce
        leftSection={SEARCH_ICON}
        onChange={handleTerm}
        placeholder={searchPlaceholder}
        value={term ?? ''}
      />
      <FilterBar onClear={onClear}>{children}</FilterBar>
    </Flex>
  )
}
