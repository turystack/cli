import { useTranslations } from 'use-intl'

import { listToQuery, queryToList } from '@turystack/query-dsl'
import { Checkbox, FilterChip, Form } from '@turystack/react-ui'

import type { RolesToolbarProps } from '@/features/roles/components/roles-toolbar/roles-toolbar.types'
import { ApplicationListToolbar } from '__SCOPE__/web-ui'

const KINDS = [
  'environment',
  'organization',
] as const

type RoleKindValue = (typeof KINDS)[number]

const KIND_LABEL = {
  environment: 'builtIn',
  organization: 'custom',
} as const satisfies Record<RoleKindValue, string>

export function RolesToolbar({ onSearchChange, search }: RolesToolbarProps) {
  const t = useTranslations('iam.roles')
  const kind = queryToList<RoleKindValue>(search.kind)
  const kinds = kind?.operator === 'in' ? kind.values : []

  function change(next: Partial<RolesToolbarProps['search']>) {
    onSearchChange({
      ...search,
      ...next,
      page: undefined,
    })
  }

  function handleKinds(values: string[]) {
    change({
      kind: listToQuery({
        operator: 'in',
        values: values as RoleKindValue[],
      }),
    })
  }

  function handleKindRemove() {
    change({
      kind: undefined,
    })
  }

  function handleTerm(term: string | undefined) {
    change({
      search: term,
    })
  }

  return (
    <ApplicationListToolbar
      onClear={handleKindRemove}
      onTermChange={handleTerm}
      searchLabel={t('search')}
      searchPlaceholder={t('searchPlaceholder')}
      term={search.search}
    >
      <FilterChip
        label={t('kindLabel')}
        onRemove={handleKindRemove}
        value={
          kinds.length > 0
            ? kinds.map((entry) => t(KIND_LABEL[entry])).join(', ')
            : undefined
        }
      >
        <Form.Field label={t('kindLabel')}>
          <Checkbox.Group
            items={KINDS.map((entry) => ({
              label: t(KIND_LABEL[entry]),
              value: entry,
            }))}
            onChange={handleKinds}
            value={kinds}
          />
        </Form.Field>
      </FilterChip>
    </ApplicationListToolbar>
  )
}
