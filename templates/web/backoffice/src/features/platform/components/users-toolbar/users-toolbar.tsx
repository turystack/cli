import { useTranslations } from 'use-intl'

import { listToQuery, queryToList } from '@turystack/query-dsl'
import { useDataOutcome } from '@turystack/react-hooks'
// turystack:if email
import { FilterChip, Form, Radio } from '@turystack/react-ui'
// turystack:else
import { FilterChip, Form } from '@turystack/react-ui'
// turystack:end

import type { UsersToolbarProps } from './users-toolbar.types'
import { ApplicationListToolbar, usePermissionReason } from '__SCOPE__/web-ui'
import { useGetOrganization } from '@/~sdk/organization/get-organization'
import { OrganizationSelect } from '@/features/platform/components/organization-select/organization-select'

export function UsersToolbar({
  onSearchChange,
  search,
}: UsersToolbarProps) {
  const t = useTranslations('iam.people')
  // turystack:if email
  const verified = search.email_verified
  // turystack:end
  const organizations = queryToList(search.organization_id)
  const organizationId =
    organizations?.operator === 'in' ? organizations.values[0] : undefined
  const read = usePermissionReason([
    'backoffice:organization.read',
  ])
  const query = useGetOrganization(
    {
      organization_id: organizationId,
    },
    {
      enabled: read.enabled,
    },
  )
  const chosen = useDataOutcome({
    query,
  })
  const chosenName = chosen.status === 'success' ? chosen.data.name : undefined
  // A filter the address brought can always be removed, even unread.
  const isUnread = !read.enabled && organizationId !== undefined

  function change(next: UsersToolbarProps['search']) {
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

  // turystack:if email
  function handleVerified(value: string) {
    change({
      email_verified: value,
    })
  }

  function handleVerifiedRemove() {
    change({
      email_verified: undefined,
    })
  }

  // turystack:end
  function handleOrganization(next: string | null) {
    change({
      organization_id:
        next === null
          ? undefined
          : listToQuery({
              operator: 'in',
              values: [
                next,
              ],
            }),
    })
  }

  function handleOrganizationRemove() {
    change({
      organization_id: undefined,
    })
  }

  function handleClear() {
    change({
      // turystack:if email
      email_verified: undefined,
      // turystack:end
      organization_id: undefined,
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
        disabledReason={isUnread ? undefined : read.reason}
        label={t('filterOrganization')}
        onRemove={handleOrganizationRemove}
        value={isUnread ? organizationId : organizationId && chosenName}
      >
        {isUnread ? null : (
        <Form.Field label={t('filterOrganization')}>
          <OrganizationSelect
            onChange={handleOrganization}
            placeholder={t('filterOrganizationPlaceholder')}
            value={organizationId ?? null}
          />
        </Form.Field>
        )}
      </FilterChip>
      {/* turystack:if email */}
      <FilterChip
        label={t('emailFilter')}
        onRemove={handleVerifiedRemove}
        value={
          verified === undefined
            ? undefined
            : verified === 'true'
              ? t('verified')
              : t('unverified')
        }
      >
        <Form.Field label={t('emailFilter')}>
          <Radio.Group
            items={[
              {
                label: t('verified'),
                value: 'true',
              },
              {
                label: t('unverified'),
                value: 'false',
              },
            ]}
            onChange={handleVerified}
            value={verified}
          />
        </Form.Field>
      </FilterChip>
      {/* turystack:end */}
    </ApplicationListToolbar>
  )
}
