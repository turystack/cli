// turystack:file-if audit
import { useTranslations } from 'use-intl'

import {
  DateText,
  DescriptionList,
  Flex,
  Identity,
  Separator,
  Typography,
} from '@turystack/react-ui'

import type { HistoryDetailsProps } from '@/features/history/components/history-details/history-details.types.js'
import { useHistoryText } from '@/features/history/hooks/use-history-text/use-history-text.js'

/** One action read whole: who, when, from where, and each field before and after. */
export function HistoryDetails({ event }: HistoryDetailsProps) {
  const t = useTranslations('audit')
  const { actionOf, actorOf, changesOf, clientOf, targetOf } = useHistoryText()
  const changes = changesOf(event)

  return (
    <Flex align="stretch" direction="column" gap="lg">
      <Identity description={targetOf(event)} title={actionOf(event)} />
      <DescriptionList
        items={[
          {
            key: 'actor',
            label: t('actorColumn'),
            value: actorOf(event),
          },
          {
            key: 'when',
            label: t('when'),
            value: <DateText value={event.occurred_at} variant="timestamp" />,
          },
          {
            key: 'where',
            label: t('where'),
            value: clientOf(event),
          },
          {
            key: 'address',
            label: t('address'),
            value: event.ip_address,
          },
          {
            key: 'device',
            label: t('device'),
            value: event.user_agent,
          },
        ]}
      />
      {changes.length > 0 && (
        <>
          <Separator />
          <Typography weight="medium">{t('changes.title')}</Typography>
          <DescriptionList
            items={changes.map((change) => ({
              key: change.field,
              label: change.label,
              value: change.value,
            }))}
          />
        </>
      )}
    </Flex>
  )
}
