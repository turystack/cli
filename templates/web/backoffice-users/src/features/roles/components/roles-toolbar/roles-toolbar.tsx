import { useTranslations } from 'use-intl'

import { listToQuery, queryToList } from '@turystack/query-dsl'
import { Checkbox, FilterChip, Form } from '@turystack/react-ui'

import type { RolesToolbarProps } from '@/features/roles/components/roles-toolbar/roles-toolbar.types'
import { ApplicationListToolbar } from '__SCOPE__/web-ui'

const AUDIENCES = [
  'platform',
  'customer',
] as const

type RoleAudienceValue = (typeof AUDIENCES)[number]

export function RolesToolbar({ onSearchChange, search }: RolesToolbarProps) {
  const t = useTranslations('iam.roles')
  const audience = queryToList<RoleAudienceValue>(search.audience)
  const audiences = audience?.operator === 'in' ? audience.values : []

  function change(next: Partial<RolesToolbarProps['search']>) {
    onSearchChange({
      ...search,
      ...next,
      page: undefined,
    })
  }

  function handleAudiences(values: string[]) {
    change({
      audience: listToQuery({
        operator: 'in',
        values: values as RoleAudienceValue[],
      }),
    })
  }

  function handleAudienceRemove() {
    change({
      audience: undefined,
    })
  }

  function handleTerm(term: string | undefined) {
    change({
      search: term,
    })
  }

  return (
    <ApplicationListToolbar
      onClear={handleAudienceRemove}
      onTermChange={handleTerm}
      searchLabel={t('search')}
      searchPlaceholder={t('searchPlaceholder')}
      term={search.search}
    >
      <FilterChip
        label={t('audienceLabel')}
        onRemove={handleAudienceRemove}
        value={
          audiences.length > 0
            ? audiences.map((entry) => t(`audiences.${entry}`)).join(', ')
            : undefined
        }
      >
        <Form.Field label={t('audienceLabel')}>
          <Checkbox.Group
            items={AUDIENCES.map((entry) => ({
              label: t(`audiences.${entry}`),
              value: entry,
            }))}
            onChange={handleAudiences}
            value={audiences}
          />
        </Form.Field>
      </FilterChip>
    </ApplicationListToolbar>
  )
}
