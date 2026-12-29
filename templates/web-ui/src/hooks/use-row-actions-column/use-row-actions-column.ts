import type { TableColumns } from '@turystack/react-ui'
import type { ReactNode } from 'react'
import { useTranslations } from 'use-intl'

/**
 * The last column of every table with row actions (ux-pattern 03-list, D9):
 * named "Options", its "…" centred in the cell and pinned to the right edge
 * while the table scrolls — one column for every list, so no table aligns or
 * sizes it by hand. The cell is the row's own ActionMenu.
 */
export function useRowActionsColumn<Row>(
  render: (row: Row) => ReactNode,
): TableColumns<Row>[number] {
  const t = useTranslations('app.actions')

  return {
    align: 'center',
    fixedWidth: true,
    key: 'actions',
    label: t('column'),
    selector: render,
    sticky: 'right',
    width: 72,
  }
}
