import { useTranslations } from 'use-intl'

import { FilterChip, Form } from '@turystack/react-ui'

import { usePermissionReason } from '__SCOPE__/web-ui'

import { useGetOrganization } from '@/~sdk/organization/get-organization'
import type { HistoryOrganizationFilterChipProps } from '@/features/history/components/history-organization-filter-chip/history-organization-filter-chip.types'
import { OrganizationSelect } from '@/features/platform/components/organization-select/organization-select'

export function HistoryOrganizationFilterChip({
  onSelectionChange,
  selection,
}: HistoryOrganizationFilterChipProps) {
  const t = useTranslations('audit')
  const read = usePermissionReason([
    'backoffice:organization.read',
  ])
  const { data: organization } = useGetOrganization(
    {
      organization_id: selection,
    },
    {
      enabled: read.enabled,
    },
  )

  // A filter the address brought can always be removed, even unread.
  const isUnread = !read.enabled && selection !== undefined

  function handleChange(organizationId: string | null) {
    onSelectionChange(organizationId ?? undefined)
  }

  function handleRemove() {
    onSelectionChange(undefined)
  }

  return (
    <FilterChip
      disabledReason={isUnread ? undefined : read.reason}
      label={t('organization')}
      onRemove={handleRemove}
      value={selection && (organization?.name ?? selection)}
    >
      {isUnread ? null : (
      <Form.Field label={t('organization')}>
        <OrganizationSelect
          onChange={handleChange}
          placeholder={t('organizationPlaceholder')}
          value={selection ?? null}
        />
      </Form.Field>
      )}
    </FilterChip>
  )
}
