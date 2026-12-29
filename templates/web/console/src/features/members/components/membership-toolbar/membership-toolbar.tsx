import { useTranslations } from 'use-intl'

import { listToQuery, queryToList } from '@turystack/query-dsl'
import { Checkbox, FilterChip, Form } from '@turystack/react-ui'

import type { MembershipToolbarProps } from '@/features/members/components/membership-toolbar/membership-toolbar.types'
import { RoleFilterChip } from '@/features/roles/components/role-filter-chip/role-filter-chip'
import { ApplicationListToolbar } from '__SCOPE__/web-ui'

const STATUSES = [
  'active',
  'suspended',
] as const

type MembershipStatusValue = (typeof STATUSES)[number]

export function MembershipToolbar({ onSearchChange, search }: MembershipToolbarProps) {
  const t = useTranslations('iam.members')
  const status = queryToList<MembershipStatusValue>(search.status)
  const statuses = status?.operator === 'in' ? status.values : []

  function change(next: Partial<MembershipToolbarProps['search']>) {
    onSearchChange({
      ...search,
      ...next,
      page: undefined,
    })
  }

  function handleStatuses(values: string[]) {
    change({
      status: listToQuery({
        operator: 'in',
        values: values as MembershipStatusValue[],
      }),
    })
  }

  function handleTerm(term: string | undefined) {
    change({
      search: term,
    })
  }

  function handleStatusRemove() {
    change({
      status: undefined,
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
      status: undefined,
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
      <FilterChip
        label={t('statusLabel')}
        onRemove={handleStatusRemove}
        value={
          statuses.length > 0
            ? statuses.map((entry) => t(`status.${entry}`)).join(', ')
            : undefined
        }
      >
        <Form.Field label={t('statusLabel')}>
          <Checkbox.Group
            items={STATUSES.map((entry) => ({
              label: t(`status.${entry}`),
              value: entry,
            }))}
            onChange={handleStatuses}
            value={statuses}
          />
        </Form.Field>
      </FilterChip>
      <RoleFilterChip
        onSelectionChange={handleRole}
        selection={search.role_id}
      />
    </ApplicationListToolbar>
  )
}
