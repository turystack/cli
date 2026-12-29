import { useTranslations } from 'use-intl'

import { listToQuery, queryToList } from '@turystack/query-dsl'
// turystack:if email
import { Checkbox, FilterChip, Form, Radio } from '@turystack/react-ui'
// turystack:else
import { Checkbox, FilterChip, Form } from '@turystack/react-ui'
// turystack:end

import type { UsersToolbarProps } from './users-toolbar.types'
import { ApplicationListToolbar } from '__SCOPE__/web-ui'

const AUDIENCES = [
  'customer',
  'platform',
] as const

type UserAudienceValue = (typeof AUDIENCES)[number]

export function UsersToolbar({
  onSearchChange,
  search,
}: UsersToolbarProps) {
  const t = useTranslations('iam.people')
  // turystack:if email
  const verified = search.email_verified
  // turystack:end
  const audience = queryToList<UserAudienceValue>(search.audience)
  const audiences = audience?.operator === 'in' ? audience.values : []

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
  function handleAudiences(values: string[]) {
    change({
      audience: listToQuery({
        operator: 'in',
        values: values as UserAudienceValue[],
      }),
    })
  }

  function handleAudienceRemove() {
    change({
      audience: undefined,
    })
  }

  function handleClear() {
    change({
      audience: undefined,
      // turystack:if email
      email_verified: undefined,
      // turystack:end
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
        label={t('audienceFilter')}
        onRemove={handleAudienceRemove}
        value={
          audiences.length > 0
            ? audiences.map((entry) => t(`audiences.${entry}`)).join(', ')
            : undefined
        }
      >
        <Form.Field label={t('audienceFilter')}>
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
