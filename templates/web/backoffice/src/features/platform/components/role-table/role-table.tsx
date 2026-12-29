import { useTranslations } from 'use-intl'

import { listToQuery } from '@turystack/query-dsl'
import { useDataOutcome } from '@turystack/react-hooks'
import {
  Badge,
  Identity,
  Table,
  type TableColumns,
  Typography,
} from '@turystack/react-ui'

import {
  ApplicationReadFailure,
  changedSearch,
  type ListPagination,
  type ListSearch,
  pagerOf,
  pageSizesOf,
  SHIPPED_ROLE_KEYS,
  tableSortOf,
  // turystack:if !localized_content
  useRoleText,
  // turystack:end
  useRowActionsColumn,
} from '__SCOPE__/web-ui'
import { useListRoles } from '@/~sdk/role/list-roles'
import { RoleActions } from '@/features/platform/components/role-actions/role-actions'
import type {
  RoleRow,
  RoleTableProps,
} from '@/features/platform/components/role-table/role-table.types'
import { usePermissionCatalogue } from '@/features/platform/hooks/use-permission-catalogue/use-permission-catalogue'
import { ROLES_TAB } from '@/features/platform/support/platform/platform.constants'
import {
  EDIT_ROLE,
  ROLE_KINDS_OF,
} from '@/features/platform/support/roles/roles.constants'
import { roleListQuery } from '@/features/platform/support/roles/roles.query'

export function RoleTable({ kind, onSearchChange, search }: RoleTableProps) {
  const t = useTranslations('iam.roles')
  // turystack:if !localized_content
  const { descriptionOf, nameOf, shippedKeysMatching } = useRoleText()
  // turystack:end
  const { chosenCountOf } = usePermissionCatalogue()
  const { mode, role, tab, ...list } = search
  const query = useListRoles({
    ...list,
    kind:
      list.kind ??
      listToQuery({
        operator: 'in',
        values: [
          ...ROLE_KINDS_OF[kind],
        ],
      }),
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

  function handleView(next: RoleRow) {
    onSearchChange({
      ...search,
      mode: undefined,
      role: next.role_id,
    })
  }

  function handleEdit(next: RoleRow) {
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
      tab: ROLES_TAB,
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

  function builtIn(row: RoleRow): boolean {
    return SHIPPED_ROLE_KEYS.some((key) => key === row.key)
  }

  const actionsColumn = useRowActionsColumn<RoleRow>((row) => (
    <RoleActions onEdit={handleEdit} onView={handleView} role={row} />
  ))

  const kindColumns: TableColumns<RoleRow> =
    kind === 'customer'
      ? [
          {
            key: 'scope',
            label: t('scope'),
            selector: (row) => (
              <Badge
                size="sm"
                variant={row.kind === 'organization' ? 'info' : 'secondary'}
              >
                {row.kind === 'organization'
                  ? t('exclusiveRole')
                  : t('standardRole')}
              </Badge>
            ),
            width: 150,
          },
          {
            key: 'organization',
            label: t('organization'),
            selector: (row) => (
              <Typography
                size="sm"
                truncate
                variant={row.organization ? undefined : 'muted'}
              >
                {row.organization?.name ?? t('standardDescription')}
              </Typography>
            ),
            width: 200,
          },
        ]
      : [
          {
            key: 'kind',
            label: t('kindLabel'),
            selector: (row) => {
              const shipped = builtIn(row)

              return (
                <Badge size="sm" variant={shipped ? 'secondary' : 'info'}>
                  {shipped ? t('builtIn') : t('custom')}
                </Badge>
              )
            },
            width: 130,
          },
        ]

  const columns: TableColumns<RoleRow> = [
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
      sticky: 'left',
      width: 300,
    },
    ...kindColumns,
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
      layoutWidth={kind === 'customer' ? 900 : 700}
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
