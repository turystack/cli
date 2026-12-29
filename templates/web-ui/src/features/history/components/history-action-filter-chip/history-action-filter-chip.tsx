// turystack:file-if audit
import { useTranslations } from 'use-intl'

import { listToQuery, queryToList } from '@turystack/query-dsl'
import { FilterChip, Form, Select } from '@turystack/react-ui'

import type { HistoryActionFilterChipProps } from '@/features/history/components/history-action-filter-chip/history-action-filter-chip.types.js'
import { useHistoryText } from '@/features/history/hooks/use-history-text/use-history-text.js'
import type { HistoryAction } from '@/features/history/support/history/history.types.js'

/** Narrows the history to the actions chosen, any number of them. */
export function HistoryActionFilterChip({
  actions,
  onSelectionChange,
  selection,
}: HistoryActionFilterChipProps) {
  const t = useTranslations('audit')
  const { actionOf } = useHistoryText()
  const list = queryToList<HistoryAction>(selection)
  const chosen = list?.operator === 'in' ? list.values : []
  const [first] = chosen
  const options = actions.map((action) => ({
    label: actionOf({
      action,
    }),
    value: action,
  }))

  function chosenText(): string | undefined {
    if (first === undefined) {
      return undefined
    }

    return chosen.length === 1
      ? actionOf({
          action: first,
        })
      : t('actionsChosen', {
          count: chosen.length,
        })
  }

  function handleChange(values: string[] | null) {
    onSelectionChange(
      listToQuery({
        operator: 'in',
        values: values ?? [],
      }),
    )
  }

  function handleRemove() {
    onSelectionChange(undefined)
  }

  return (
    <FilterChip
      label={t('actionColumn')}
      onRemove={handleRemove}
      value={chosenText()}
    >
      <Form.Field label={t('actionColumn')}>
        <Select
          mode="multiple"
          onChange={handleChange}
          optionLabel="label"
          options={options}
          optionValue="value"
          placeholder={t('actionPlaceholder')}
          searchable
          value={chosen}
        />
      </Form.Field>
    </FilterChip>
  )
}
