import { useTranslations } from 'use-intl'

// turystack:if !localized_content
import { listToQuery } from '@turystack/query-dsl'
// turystack:end
import { useDataOutcome } from '@turystack/react-hooks'
import { Badge, Identity, Table, type TableColumns } from '@turystack/react-ui'

import {
  ApplicationReadFailure,
  changedSearch,
  type ListPagination,
  type ListSearch,
  pagerOf,
  pageSizesOf,
  tableSortOf,
  // turystack:if !localized_content
  useRoleText,
  // turystack:end
  useRowActionsColumn,
} from '__SCOPE__/web-ui'
import { useListRoles } from '@/~sdk/role/list-roles'
import type { PlatformRole } from '@/~sdk/types/platform-role'
import { RoleActions } from '@/features/roles/components/role-actions/role-actions'
import type { RoleTableProps } from '@/features/roles/components/role-table/role-table.types'
import { usePermissionCatalogue } from '@/features/roles/hooks/use-permission-catalogue/use-permission-catalogue'
import { EDIT_ROLE } from '@/features/roles/support/roles/roles.constants'
import { roleListQuery } from '@/features/roles/support/roles/roles.query'

export function RoleTable({ onSearchChange, search }: RoleTableProps) {
  const t = useTranslations('iam.roles')
  // turystack:if !localized_content
  const { descriptionOf, nameOf, shippedKeysMatching } = useRoleText()
  // turystack:end
  const { chosenCountOf } = usePermissionCatalogue()
  const { mode, role, ...list } = search
  const query = useListRoles({
    ...list,
    // turystack:if !localized_content
    search_key: listToQuery({
      operator: 'in',
      values: shippedKeysMatching(list.search),
    }),
    // turystack:end
  })
  const outcome = useDataOutcome({
    query,
    select: (page) => page.data,
  })

  function handleView(next: PlatformRole) {
    onSearchChange({
      ...search,
      mode: undefined,
      role: next.role_id,
    })
  }

  function handleEdit(next: PlatformRole) {
    onSearchChange({
      ...search,
      mode: EDIT_ROLE,
      role: next.role_id,
    })
  }

  function handleListChange(next: ListSearch) {
    onSearchChange({
      ...next,
      mode,
      role,
    })
  }

  function handlePage(pagination: ListPagination) {
    handleListChange(
      changedSearch(roleListQuery, list, {
        pagination,
      }),
    )
  }

  const sorting = tableSortOf(roleListQuery, list, handleListChange)

  const actionsColumn = useRowActionsColumn<PlatformRole>((row) => (
    <RoleActions onEdit={handleEdit} onView={handleView} role={row} />
  ))

  const columns: TableColumns<PlatformRole> = [
    {
      key: 'name',
      label: t('name'),
      selector: (row) => (
        <Identity
          // turystack:if localized_content
          description={row.description ?? undefined}
          // turystack:else
          description={descriptionOf(row) ?? undefined}
          // turystack:end
          size="sm"
          // turystack:if localized_content
          title={row.name}
          // turystack:else
          title={nameOf(row)}
          // turystack:end
          variant="table"
        />
      ),
      sorter: true,
      width: 320,
    },
    {
      key: 'audience',
      label: t('audienceLabel'),
      selector: (row) => (
        <Badge
          size="sm"
          variant={row.audience === 'customer' ? 'info' : 'secondary'}
        >
          {t(`audiences.${row.audience}`)}
        </Badge>
      ),
      width: 130,
    },
    {
      key: 'permissions',
      label: t('permissions'),
      selector: (row) => {
        const count = chosenCountOf(row)

        return count === undefined
          ? null
          : t('permissionCount', {
              count,
            })
      },
      width: 150,
    },
    actionsColumn,
  ]

  return (
    <Table
      activeKey={role}
      columns={columns}
      density="compact"
      errorSection={
        outcome.status === 'error' ? (
          <ApplicationReadFailure
            error={outcome.error}
            onRetry={outcome.retry}
          />
        ) : undefined
      }
      itemKey="role_id"
      layoutWidth={680}
      onRowClick={handleView}
      onSortChange={sorting.onSortChange}
      outcome={outcome}
      pagination={
        query.data
          ? pagerOf(query.data.meta, handlePage, pageSizesOf(roleListQuery))
          : undefined
      }
      sort={sorting.sort}
    />
  )
}
