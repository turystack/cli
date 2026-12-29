import { useTranslations } from 'use-intl'

import { listToQuery, queryToList } from '@turystack/query-dsl'
import { Checkbox, FilterChip, Form } from '@turystack/react-ui'

import type {
  OrganizationKind,
  OrganizationStatus,
} from '@/features/platform/components/organization-badges/organization-badges.types'
import { ApplicationListToolbar, type ListSearch } from '__SCOPE__/web-ui'

import type { OrganizationsToolbarProps } from './organizations-toolbar.types'

const KINDS: OrganizationKind[] = [
  'customer',
  'platform',
]

const STATUSES: OrganizationStatus[] = [
  'active',
  'suspended',
]

export function OrganizationsToolbar({
  onSearchChange,
  search: value,
}: OrganizationsToolbarProps) {
  const t = useTranslations('iam.organizations')
  const kind = queryToList<OrganizationKind>(value.kind)
  const status = queryToList<OrganizationStatus>(value.status)
  const kinds = kind?.operator === 'in' ? kind.values : []
  const statuses = status?.operator === 'in' ? status.values : []

  function change(next: ListSearch) {
    onSearchChange({
      ...value,
      ...next,
      page: undefined,
    })
  }

  function handleTerm(term: string | undefined) {
    change({
      search: term,
    })
  }

  function handleKinds(values: string[]) {
    change({
      kind: listToQuery({
        operator: 'in',
        values: values as OrganizationKind[],
      }),
    })
  }

  function handleStatuses(values: string[]) {
    change({
      status: listToQuery({
        operator: 'in',
        values: values as OrganizationStatus[],
      }),
    })
  }

  function handleKindRemove() {
    change({
      kind: undefined,
    })
  }

  function handleStatusRemove() {
    change({
      status: undefined,
    })
  }

  function handleClear() {
    change({
      kind: undefined,
      status: undefined,
    })
  }

  return (
    <ApplicationListToolbar
      onClear={handleClear}
      onTermChange={handleTerm}
      searchLabel={t('search')}
      searchPlaceholder={t('searchPlaceholder')}
      term={value.search}
    >
        <FilterChip
          label={t('kindLabel')}
          onRemove={handleKindRemove}
          value={
            kinds.length > 0
              ? kinds.map((entry) => t(`kinds.${entry}`)).join(', ')
              : undefined
          }
        >
          <Form.Field
            label={t('kindLabel')}
            tooltip={t('kindTooltip')}
          >
            <Checkbox.Group
              items={KINDS.map((entry) => ({
                label: t(`kinds.${entry}`),
                value: entry,
              }))}
              onChange={handleKinds}
              value={kinds}
            />
          </Form.Field>
        </FilterChip>
        <FilterChip
          label={t('status')}
          onRemove={handleStatusRemove}
          value={
            statuses.length > 0
              ? statuses.map((entry) => t(`statuses.${entry}`)).join(', ')
              : undefined
          }
        >
          <Form.Field
            label={t('status')}
            tooltip={t('statusTooltip')}
          >
            <Checkbox.Group
              items={STATUSES.map((entry) => ({
                label: t(`statuses.${entry}`),
                value: entry,
              }))}
              onChange={handleStatuses}
              value={statuses}
            />
          </Form.Field>
        </FilterChip>
    </ApplicationListToolbar>
  )
}
