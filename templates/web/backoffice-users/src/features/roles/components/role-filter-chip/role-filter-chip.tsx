import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'use-intl'

import { listToQuery, queryToList } from '@turystack/query-dsl'
import { useDataOutcome } from '@turystack/react-hooks'
import { Checkbox, FilterChip, Form } from '@turystack/react-ui'

import { everyTeamRoleQueryOptions } from '@/support/every-row/every-row'

// turystack:if localized_content
import { usePermissionReason } from '__SCOPE__/web-ui'
// turystack:else
import { usePermissionReason, useRoleText } from '__SCOPE__/web-ui'
// turystack:end
import type { RoleFilterChipProps } from '@/features/roles/components/role-filter-chip/role-filter-chip.types'

export function RoleFilterChip({
  onSelectionChange,
  selection,
}: RoleFilterChipProps) {
  const t = useTranslations('iam.roles')
  // turystack:if !localized_content
  const { nameOf } = useRoleText()
  // turystack:end
  const read = usePermissionReason([
    'backoffice:role.read',
  ])
  const query = useQuery({
    ...everyTeamRoleQueryOptions(),
    enabled: read.enabled,
  })
  const outcome = useDataOutcome({
    query,
  })
  const roles = outcome.status === 'success' ? outcome.data : []
  const list = queryToList(selection)
  const chosen = list?.operator === 'in' ? list.values : []
  const picked = new Set(chosen)
  // A filter the address brought can always be removed, even unread.
  const isUnread = !read.enabled && chosen.length > 0
  const names = roles
    .filter((role) => picked.has(role.role_id))
    // turystack:if localized_content
    .map((role) => role.name)
    // turystack:else
    .map((role) => nameOf(role))
    // turystack:end

  function handleChange(values: string[]) {
    onSelectionChange(
      listToQuery({
        operator: 'in',
        values,
      }),
    )
  }

  function handleRemove() {
    onSelectionChange(undefined)
  }

  return (
    <FilterChip
      disabledReason={isUnread ? undefined : read.reason}
      label={t('filterLabel')}
      onRemove={handleRemove}
      value={
        chosen.length > 0
          ? (isUnread ? chosen : names).join(', ')
          : undefined
      }
    >
      {isUnread ? null : (
      <Form.Field label={t('filterLabel')}>
        <Checkbox.Group
          items={roles.map((role) => ({
            // turystack:if localized_content
            label: role.name,
            // turystack:else
            label: nameOf(role),
            // turystack:end
            value: role.role_id,
          }))}
          onChange={handleChange}
          value={chosen}
        />
      </Form.Field>
      )}
    </FilterChip>
  )
}
