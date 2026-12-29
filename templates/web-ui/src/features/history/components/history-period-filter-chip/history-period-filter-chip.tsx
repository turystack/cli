// turystack:file-if audit
import { useTranslations } from 'use-intl'

import { FilterChip, Form, Radio } from '@turystack/react-ui'

import type { HistoryPeriodFilterChipProps } from '@/features/history/components/history-period-filter-chip/history-period-filter-chip.types.js'
import {
  HISTORY_PERIOD_ORDER,
  HISTORY_PERIODS,
} from '@/features/history/support/history/history.constants.js'

/** Narrows the history to the last days, counted from the moment it is read. */
export function HistoryPeriodFilterChip({
  onSelectionChange,
  selection,
}: HistoryPeriodFilterChipProps) {
  const t = useTranslations('audit')
  const chosen = HISTORY_PERIOD_ORDER.find(
    (period) => HISTORY_PERIODS[period] === selection,
  )

  function handleRemove() {
    onSelectionChange(undefined)
  }

  return (
    <FilterChip
      label={t('period')}
      onRemove={handleRemove}
      value={chosen === undefined ? selection : t(`periods.${chosen}`)}
    >
      <Form.Field label={t('period')}>
        <Radio.Group
          items={HISTORY_PERIOD_ORDER.map((period) => ({
            label: t(`periods.${period}`),
            value: HISTORY_PERIODS[period],
          }))}
          onChange={onSelectionChange}
          value={selection}
        />
      </Form.Field>
    </FilterChip>
  )
}
