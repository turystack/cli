import { useState } from 'react'
import { useTranslations } from 'use-intl'

import { useDataOutcome } from '@turystack/react-hooks'
import { Select } from '@turystack/react-ui'

import {
  ApplicationReadFailure,
  permittedOutcomeOf,
  searchTermOf,
  usePermissionReason,
} from '__SCOPE__/web-ui'
import { useListOrganizations } from '@/~sdk/organization/list-organizations'
import type { OrganizationSelectProps } from '@/features/platform/components/organization-select/organization-select.types'

const CUSTOMER_PAGE = 20

export function OrganizationSelect({
  ariaLabel,
  onChange,
  placeholder,
  value,
}: OrganizationSelectProps) {
  const t = useTranslations('iam.organizations')
  const [typed, setTyped] = useState('')
  const read = usePermissionReason([
    'backoffice:organization.read',
  ])
  const query = useListOrganizations(
    {
      kind: 'customer',
      limit: CUSTOMER_PAGE,
      search: searchTermOf(typed),
    },
    {
      enabled: read.enabled,
    },
  )
  const organizations = permittedOutcomeOf(
    read,
    useDataOutcome({
      empty: () => false,
      query,
      select: (page) => page.data,
    }),
  )

  return (
    <Select
      ariaLabel={ariaLabel}
      debounce
      errorSection={
        organizations.status === 'error' ? (
          <ApplicationReadFailure
            error={organizations.error}
            onRetry={organizations.retry}
          />
        ) : undefined
      }
      mode="single"
      onChange={onChange}
      onSearchChange={setTyped}
      optionLabel="name"
      optionValue="organization_id"
      outcome={organizations}
      placeholder={placeholder}
      searchable
      searchPlaceholder={t('searchPlaceholder')}
      value={value}
    />
  )
}
