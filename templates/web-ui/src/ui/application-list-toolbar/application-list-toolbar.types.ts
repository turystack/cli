import type { FilterBarProps } from '@turystack/react-ui'
import type { ReactNode } from 'react'

export type ApplicationListToolbarProps = Pick<FilterBarProps, 'onClear'> & {
  children: ReactNode // the list's FilterChips; at least one, always shown
  onTermChange: (term: string | undefined) => void // the term typed; undefined for a blank box
  searchLabel: string // names the search box
  searchPlaceholder: string // "Search by …": the fields the list searches
  term?: string // the term the address holds
}
