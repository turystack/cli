import { useTranslations } from 'use-intl'

import type { InvitationsToolbarProps } from '@/features/members/components/invitations-toolbar/invitations-toolbar.types'
import { RoleFilterChip } from '@/features/roles/components/role-filter-chip/role-filter-chip'
import { ApplicationListToolbar } from '__SCOPE__/web-ui'

export function InvitationsToolbar({
  onSearchChange,
  search,
}: InvitationsToolbarProps) {
  const t = useTranslations('iam.invitations')

  function change(next: Partial<InvitationsToolbarProps['search']>) {
    onSearchChange({
      ...search,
      ...next,
      page: undefined,
    })
  }

  function handleClear() {
    change({
      role_id: undefined,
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
