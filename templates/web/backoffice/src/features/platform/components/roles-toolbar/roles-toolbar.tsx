import { useTranslations } from 'use-intl'

import { listToQuery, queryToList } from '@turystack/query-dsl'
import { Checkbox, FilterChip, Form } from '@turystack/react-ui'

import type { RolesToolbarProps } from '@/features/platform/components/roles-toolbar/roles-toolbar.types'
import { ROLES_TAB } from '@/features/platform/support/platform/platform.constants'
import { ROLE_KINDS_OF } from '@/features/platform/support/roles/roles.constants'
import { ApplicationListToolbar } from '__SCOPE__/web-ui'

type CustomerRoleKind = (typeof ROLE_KINDS_OF.customer)[number]

const KIND_LABEL = {
  environment: 'standardRole',
  organization: 'exclusiveRole',
} as const satisfies Record<CustomerRoleKind, string>

export function RolesToolbar({ kind, onSearchChange, search }: RolesToolbarProps) {
  const t = useTranslations('iam.roles')
  const picked = queryToList<CustomerRoleKind>(search.kind)
  const kinds = picked?.operator === 'in' ? picked.values : []

  function change(next: Partial<RolesToolbarProps['search']>) {
    onSearchChange({
      ...search,
      ...next,
      page: undefined,
      tab: ROLES_TAB,
    })
  }

  function handleKinds(values: string[]) {
    change({
      kind:
        values.length > 0
          ? listToQuery({
              operator: 'in',
              values: values as CustomerRoleKind[],
            })
          : undefined,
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
      {kind === 'customer' ? (
        <FilterChip
          label={t('scope')}
          onRemove={handleKindRemove}
          value={
            kinds.length > 0
              ? kinds.map((entry) => t(KIND_LABEL[entry])).join(', ')
              : undefined
          }
        >
          <Form.Field label={t('scope')}>
            <Checkbox.Group
              items={ROLE_KINDS_OF.customer.map((entry) => ({
                label: t(KIND_LABEL[entry]),
                value: entry,
              }))}
              onChange={handleKinds}
              value={kinds}
            />
          </Form.Field>
        </FilterChip>
      ) : null}
    </ApplicationListToolbar>
  )
}
