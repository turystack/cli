import { useTranslations } from 'use-intl'

import type { MemberListToolbarProps } from '@/features/members/components/member-list-toolbar/member-list-toolbar.types'
import { RoleFilterChip } from '@/features/roles/components/role-filter-chip/role-filter-chip'
import { ApplicationListToolbar } from '__SCOPE__/web-ui'

export function MemberListToolbar({
  onSearchChange,
  search,
  words,
}: MemberListToolbarProps) {
  const t = useTranslations(words)

  function change(next: Partial<MemberListToolbarProps['search']>) {
    onSearchChange({
      ...search,
      ...next,
      page: undefined,
    })
  }

  function handleTerm(term: string | undefined) {
    change({
      search: term,
    })
  }

  function handleRole(value: string | undefined) {
    change({
      role_id: value,
    })
  }

  function handleClear() {
    change({
      role_id: undefined,
    })
  }

  return (
    <ApplicationListToolbar
      onClear={handleClear}
      onTermChange={handleTerm}
      searchLabel={t('search')}
      searchPlaceholder={t('searchPlaceholder')}
      term={search.search}
    >
      <RoleFilterChip
        onSelectionChange={handleRole}
        selection={search.role_id}
      />
    </ApplicationListToolbar>
  )
}
