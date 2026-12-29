import { useTranslations } from 'use-intl'

import { useDataOutcome } from '@turystack/react-hooks'
import { Loaded, Sheet } from '@turystack/react-ui'

import { ApplicationReadFailure, HistoryDetails } from '__SCOPE__/web-ui'

import { useGetAuditEvent } from '@/~sdk/audit-event/get-audit-event'
import type { HistorySheetProps } from '@/features/history/components/history-sheet/history-sheet.types'

export function HistorySheet({ entry, onClose }: HistorySheetProps) {
  const t = useTranslations('audit')
  const query = useGetAuditEvent({
    audit_event_id: entry,
  })
  const outcome = useDataOutcome({
    query,
  })

  return (
    <Sheet
      onChange={onClose}
      open={entry !== undefined}
      size="md"
    >
      <Sheet.Header
        bordered
        closable
      >
        <Sheet.Header.Title>{t('detailTitle')}</Sheet.Header.Title>
        <Sheet.Header.Description>
          {t('detailDescription')}
        </Sheet.Header.Description>
      </Sheet.Header>
      <Sheet.Body>
        <Loaded
          errorSection={
            outcome.status === 'error' ? (
              <ApplicationReadFailure
                error={outcome.error}
                onRetry={outcome.retry}
              />
            ) : undefined
          }
          outcome={outcome}
          size="sm"
        >
          {(event) => <HistoryDetails event={event} />}
        </Loaded>
      </Sheet.Body>
    </Sheet>
  )
}
